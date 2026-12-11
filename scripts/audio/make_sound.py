"""make_sound.py — собирает саундтрек ролика (музыка + SFX) в один WAV для Remotion.

  python make_sound.py --plan <проект>/sound.json --out <проект>/public/audio/soundtrack.wav
  python make_sound.py --list            # настроения музыки и библиотека SFX

sound.json (время в секундах от начала ролика):
{
  "duration": 30,
  "music": [                                   # генерируемая музыка: смежные секции
    {"start": 0,  "end": 12, "mood": "tension", "intensity": 0.5},
    {"start": 12, "end": 30, "mood": "triumph", "intensity": 0.8}
  ],
  "musicFile": "public/audio/track.mp3",       # ИЛИ трек пользователя (тогда "music" игнорируется)
  "musicGainDb": -4,                           # громкость музыки относительно SFX
  "sfx": [
    {"at": 0.0,  "name": "riser",  "gain": -8},
    {"at": 2.0,  "name": "impact", "gain": -4},
    {"at": 5.4,  "name": "whoosh", "gain": -10, "dur": 0.6, "seed": 3},
    {"at": 9.0,  "name": "public/audio/click.wav", "gain": -6}   # свой файл
  ],
  "voiceFile": "public/audio/voice.wav",       # опционально: музыка приглушается под голос
  "musicDuck": [{"start": 8.7, "end": 9.6, "db": -6}]  # опционально: провалы музыки на моменты (ramp 0.12 с)
}
Пути считаются от папки, где лежит sound.json. Итог нормализуется примерно к -14 LUFS (через ffmpeg loudnorm, если он есть).
"""
import argparse, json, os, subprocess, sys, tempfile
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dsp import SR, secs, db, rms_db, place, write_wav, as_stereo, lp  # noqa: E402
import sfx as SFX  # noqa: E402
import music as MUSIC  # noqa: E402


def load_audio(path):
    """Декодирует любой аудиофайл через ffmpeg в 48 кГц стерео float32."""
    cmd = ["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()


def envelope(x, att=0.03, rel=0.45):
    m = np.abs(x).max(axis=1)
    hop = secs(0.01); n = len(m) // hop + 1
    blocks = np.array([m[i * hop:(i + 1) * hop].max() if i * hop < len(m) else 0 for i in range(n)])
    out = np.zeros(n); a, r = np.exp(-0.01 / att), np.exp(-0.01 / rel); v = 0
    for i, b in enumerate(blocks):
        v = a * v + (1 - a) * b if b > v else r * v + (1 - r) * b
        out[i] = v
    return np.repeat(out, hop)[:len(x)]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--plan"); ap.add_argument("--out"); ap.add_argument("--list", action="store_true")
    ap.add_argument("--lufs", type=float, default=-14.0); ap.add_argument("--seed", type=int, default=1)
    a = ap.parse_args()
    if a.list or not a.plan:
        print("Настроения музыки:")
        for k, v in MUSIC.MOODS.items(): print(f"  {k:9s} {v['bpm']:>3} bpm")
        print("SFX:")
        for k, v in SFX.LIB.items(): print(f"  {k:11s} {v['dur']:>4.1f}s  {v['desc']}")
        return

    base = os.path.dirname(os.path.abspath(a.plan))
    plan = json.load(open(a.plan, encoding="utf-8"))
    total = float(plan["duration"])
    rel = lambda p: p if os.path.isabs(p) else os.path.join(base, p)
    n = secs(total)

    # музыка
    if plan.get("musicFile"):
        mus = load_audio(rel(plan["musicFile"]))
        if len(mus) < n: mus = np.concatenate([mus] * (n // max(1, len(mus)) + 1))
        mus = mus[:n].copy(); k = secs(min(2.0, total / 4)); mus[-k:] *= np.linspace(1, 0, k)[:, None]
        mus *= db(-20 - rms_db(mus))
    elif plan.get("music"):
        mus = MUSIC.render_score(plan["music"], total, a.seed)[:n]
    else:
        mus = np.zeros((n, 2), np.float32)
    mus = np.pad(mus, ((0, max(0, n - len(mus))), (0, 0)))
    mus *= db(plan.get("musicGainDb", 0))

    # провалы музыки на моменты (отказ, вдох перед развязкой): плавные рампы 0.12 с
    for d in plan.get("musicDuck", []):
        g = np.ones(n, np.float32)
        s0, s1, r = secs(d["start"]), secs(d["end"]), secs(d.get("ramp", 0.12))
        g[s0:s1] = db(d.get("db", -6))
        if r > 0:
            g[max(0, s0 - r):s0] = np.linspace(1, db(d.get("db", -6)), min(r, s0))
            g[s1:s1 + r] = np.linspace(db(d.get("db", -6)), 1, len(g[s1:s1 + r]))
        mus *= g[:, None]

    # голос: приглушаем музыку под ним
    voice = None
    if plan.get("voiceFile"):
        voice = load_audio(rel(plan["voiceFile"]))[:n]
        voice = np.pad(voice, ((0, n - len(voice)), (0, 0)))
        env = envelope(voice); duck = 1 - (1 - db(-9)) * np.clip(env / (env.max() + 1e-9) * 4, 0, 1)
        mus *= duck[:, None]

    # SFX
    fx = np.zeros((n, 2), np.float32)
    for c in plan.get("sfx", []):
        name = c["name"]
        if name in SFX.LIB:
            y = SFX.make(name, dur=c.get("dur"), seed=c.get("seed"), **({"pitch": c["pitch"]} if "pitch" in c else {}))
        else:
            y = as_stereo(load_audio(rel(name)))
        place(fx, y, secs(c["at"]), db(c.get("gain", -8)))

    mix = mus + fx + (voice if voice is not None else 0)
    out = a.out or os.path.join(base, "public", "audio", "soundtrack.wav")
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    peak = np.abs(mix).max()
    if peak > 0.98: mix *= 0.98 / peak
    with tempfile.TemporaryDirectory() as td:
        tmp = os.path.join(td, "raw.wav"); write_wav(tmp, mix)
        try:
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-af",
                            f"loudnorm=I={a.lufs}:TP=-1.5:LRA=11", "-ar", str(SR), out], check=True)
        except (FileNotFoundError, subprocess.CalledProcessError):
            write_wav(out, mix)
    print(f"wrote {out}  ({total:.1f}s, sfx cues: {len(plan.get('sfx', []))})")


if __name__ == "__main__":
    main()
