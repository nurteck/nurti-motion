#!/usr/bin/env python3
"""pick_music.py — разобрать трек и выбрать из него кусок под ролик, ставя ключевые события на удары.

Агент не слышит музыку, поэтому смотрит на неё цифрами: темп, сетка ударов, сильные доли (начало такта),
карта громкости, моменты «вступления» (бит/дроп). Только numpy + scipy + ffmpeg (librosa не нужна).

Примеры:
  # 1) паспорт трека: темп, такты, вступления, громкость по секундам
  python pick_music.py track.mp3
  # 2) подобрать кусок под ролик 20 с: события ролика (секунды ролика) встают на удары,
  #    а вступление бита — на 3.5 с ролика
  python pick_music.py track.mp3 --film 20 --events "0.35:удар,3.5:принтер,11.3:продано,16.1:лого" --entry-at 3.5
  # 3) вырезать выбранный кусок (48 кГц, стерео, затухание в конце)
  python pick_music.py track.mp3 --film 20 --offset 11.8 --render public/audio/music.wav --fade-out 1.8
  # события из файла и JSON-отчёт для проекта
  python pick_music.py track.mp3 --film 20 --events-file events.json --json music-report.json

events.json: [{"t": 0.35, "label": "удар", "weight": 2, "downbeat": true}, ...]
  weight — важность (по умолчанию 1); downbeat — хотеть сильную долю (начало такта), а не любой удар.

Что выдаёт подбор: 5 лучших смещений (с какой секунды трека начать) и для каждого — на сколько кадров
каждое событие промахивается мимо ближайшего удара. Если промах > 2 кадров — сдвинь событие в ролике
на этот удар (это дешевле, чем искать другой трек). Слушать финальный выбор всё равно должен человек.
"""
import argparse, json, subprocess, sys
import numpy as np
from scipy.signal import stft, find_peaks

SR = 22050
HOP = 512
FPS_ENV = SR / HOP


def load(path, sr=SR, ch=1):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', str(ch), '-ar', str(sr), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32)
    return x.reshape(-1, ch) if ch > 1 else x


def onset_env(x):
    _, _, Z = stft(x, SR, nperseg=2048, noverlap=2048 - HOP, boundary=None, padded=False)
    S = np.log1p(30 * np.abs(Z))
    flux = np.maximum(0, np.diff(S, axis=1)).sum(0)
    low = np.maximum(0, np.diff(S[:24], axis=1)).sum(0)  # < ~260 Гц: бочка
    def norm(v):
        v = v - np.convolve(v, np.ones(16) / 16, 'same')
        v = np.maximum(v, 0)
        return v / (v.std() + 1e-9)
    return norm(flux), norm(low)


def tempo(env):
    e = env - env.mean()
    ac = np.correlate(e, e, 'full')[len(e) - 1:]
    lags = np.arange(len(ac))
    bpm = np.where(lags > 0, 60 * FPS_ENV / np.maximum(lags, 1), 0)
    ok = (bpm >= 60) & (bpm <= 190)
    prior = np.exp(-0.5 * (np.log2(np.maximum(bpm, 1) / 118) / 0.9) ** 2)  # мягкое предпочтение 90–150
    score = np.where(ok, ac * prior, -np.inf)
    cands = []
    for i in np.argsort(score)[::-1]:
        if not np.isfinite(score[i]):
            break
        # уточнение по параболе
        if 1 <= i < len(ac) - 1:
            a, b, c = ac[i - 1], ac[i], ac[i + 1]
            d = 0.5 * (a - c) / (a - 2 * b + c + 1e-12)
        else:
            d = 0
        v = 60 * FPS_ENV / (i + d)
        if all(abs(v - u) / u > 0.04 for u, _ in cands):
            cands.append((v, float(score[i])))
        if len(cands) == 3:
            break
    return cands


def track_beats(env, bpm, tight=100.0):
    """Динамическое программирование (Ellis 2007): удары на пиках огибающей с постоянным шагом."""
    period = 60 * FPS_ENV / bpm
    n = len(env)
    score = env.copy().astype(float)
    back = -np.ones(n, int)
    lo, hi = int(round(period * 0.5)), int(round(period * 2))
    offs = np.arange(-hi, -lo + 1)
    pen = -tight * (np.log(-offs / period)) ** 2
    for i in range(hi, n):
        cand = score[i + offs] + pen
        j = np.argmax(cand)
        score[i] += cand[j]
        back[i] = i + offs[j]
    # последний удар — лучший в последнем периоде
    i = n - hi + np.argmax(score[n - hi:])
    beats = []
    while i >= 0:
        beats.append(i)
        i = back[i]
    return np.array(beats[::-1]) / FPS_ENV


def downbeat_phase(beats, low_env):
    """Какая доля из 4 — начало такта: где сильнее бочка."""
    idx = np.clip((beats * FPS_ENV).astype(int), 0, len(low_env) - 1)
    vals = low_env[idx]
    sums = [vals[p::4].mean() if len(vals[p::4]) else 0 for p in range(4)]
    p = int(np.argmax(sums))
    srt = sorted(sums)
    conf = (srt[-1] - srt[-2]) / (srt[-1] + 1e-9)
    return p, float(conf)


def loudness_curve(x, step=0.5):
    n = int(step * SR)
    k = len(x) // n
    r = np.sqrt((x[:k * n].reshape(k, n) ** 2).mean(1) + 1e-12)
    return 20 * np.log10(r)


def entries(curve, step=0.5, win=4.0, jump=3.0):
    """Вступления: средняя громкость за win после точки выше, чем до неё, на jump дБ и больше."""
    w = int(win / step)
    out = []
    for i in range(w, len(curve) - w):
        d = curve[i:i + w].mean() - curve[i - w:i].mean()
        if d >= jump:
            out.append((i * step, float(d)))
    # оставляем локальные максимумы скачка
    res = []
    for t, d in out:
        if res and t - res[-1][0] < win:
            if d > res[-1][1]:
                res[-1] = (t, d)
        else:
            res.append((t, d))
    # уточнение до ближайшего пика внутри окна по резкому росту
    return res


def parse_events(a):
    ev = []
    if a.events_file:
        ev = json.load(open(a.events_file, encoding='utf-8'))
    if a.events:
        for part in a.events.split(','):
            t, _, lab = part.partition(':')
            ev.append({'t': float(t), 'label': lab or t})
    return ev


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('track')
    ap.add_argument('--film', type=float, help='длина ролика, с')
    ap.add_argument('--events', help='"t:метка,t:метка" — секунды ролика')
    ap.add_argument('--events-file')
    ap.add_argument('--entry-at', type=float, help='на какую секунду ролика поставить вступление бита')
    ap.add_argument('--fps', type=float, default=30)
    ap.add_argument('--offset', type=float, help='с какой секунды трека начать (для --render или проверки)')
    ap.add_argument('--render')
    ap.add_argument('--fade-in', type=float, default=0.03)
    ap.add_argument('--fade-out', type=float, default=1.8)
    ap.add_argument('--json')
    ap.add_argument('--bpm', type=float, help='задать темп вручную (если авто ошиблось вдвое)')
    a = ap.parse_args()

    x = load(a.track)
    dur = len(x) / SR
    env, low = onset_env(x)
    cands = tempo(env)
    bpm = a.bpm or cands[0][0]
    beats = track_beats(env, bpm)
    p, conf = downbeat_phase(beats, low)
    downs = beats[p::4]
    curve = loudness_curve(x)
    ent = entries(curve)
    rep = {'track': a.track, 'duration': round(dur, 2), 'bpm': round(bpm, 2),
           'bpm_candidates': [round(c[0], 2) for c in cands], 'beat_period': round(60 / bpm, 4),
           'downbeat_confidence': round(conf, 2), 'entries': [{'t': round(t, 2), 'jump_db': round(d, 1)} for t, d in ent],
           'beats': [round(b, 3) for b in beats], 'downbeats': [round(b, 3) for b in downs]}

    print(f'Трек: {dur:.1f} с · темп ≈ {bpm:.1f} BPM (варианты: {", ".join(f"{c[0]:.1f}" for c in cands)}) · удар каждые {60/bpm:.3f} с')
    print(f'Сильная доля: каждая 4-я, уверенность {conf:.2f}' + ('  (низкая — проверь на слух)' if conf < 0.15 else ''))
    print('Вступления (рост громкости ≥3 дБ):', ', '.join(f'{t:.1f} с (+{d:.1f} дБ)' for t, d in ent) or 'нет')
    print('Громкость по 2 с (дБ RMS):', ' '.join(f'{i*2}:{curve[i*4:i*4+4].mean():.0f}' for i in range(len(curve) // 4)))

    events = parse_events(a)
    if a.film and (events or a.entry_at is not None) and a.offset is None:
        step = 0.01
        best = []
        bt, dn = np.array(beats), np.array(downs)
        end_drop = [t for t, _ in entries(-curve)]  # спады (концовки, брейки)
        for o in np.arange(0, max(0.01, dur - a.film - 0.5), step):
            s = 0.0
            det = []
            for e in events:
                tt = o + e['t']
                grid = dn if e.get('downbeat') else bt
                k = np.argmin(np.abs(grid - tt))
                miss = (grid[k] - tt) * a.fps
                s += e.get('weight', 1) * min(abs(miss), 8) ** 1.5
                det.append((e['label'], e['t'], miss))
            if a.entry_at is not None and ent:
                em = min(abs(o + a.entry_at - t) for t, _ in ent)
                s += 6 * min(em * a.fps / 3, 10) ** 1.2
            # не брать кусок, где внутри ролика трек затихает (брейк/конец)
            for t in end_drop:
                if o + 1 < t < o + a.film - 2:
                    s += 25
            best.append((s, o, det))
        best.sort(key=lambda z: z[0])
        picked = []
        for s, o, det in best:
            if all(abs(o - q[1]) > 1.0 for q in picked):
                picked.append((s, o, det))
            if len(picked) == 5:
                break
        print('\nЛучшие куски (offset = с какой секунды трека начать):')
        for s, o, det in picked:
            ms = ', '.join(f'{lab} {miss:+.1f} кадр' for lab, _, miss in det)
            print(f'  offset {o:6.2f} с · штраф {s:6.1f} · {ms}')
        s0, o0, det0 = picked[0]
        moves = [f'{lab}: {t:.2f} → {t + m / a.fps:.2f} с' for lab, t, m in det0 if abs(m) > 2]
        if moves:
            print(f'\nДля offset {o0:.2f}: сдвинь события ролика на удар — ' + '; '.join(moves))
        rep['picks'] = [{'offset': round(o, 2), 'penalty': round(s, 1), 'events': [{'label': l, 't': t, 'miss_frames': round(m, 1)} for l, t, m in det]} for s, o, det in picked]

    if a.offset is not None and events:
        print(f'\nПроверка offset {a.offset}:')
        for e in events:
            tt = a.offset + e['t']
            k = np.argmin(np.abs(beats - tt))
            print(f'  {e["label"]:>12} {e["t"]:6.2f} с ролика → ближайший удар {beats[k] - a.offset:6.2f} с ({(beats[k]-tt)*a.fps:+.1f} кадр)')

    if a.render:
        if a.offset is None or not a.film:
            sys.exit('--render требует --offset и --film')
        af = f'afade=t=in:st=0:d={a.fade_in},afade=t=out:st={a.film - a.fade_out:.3f}:d={a.fade_out}'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(a.offset), '-t', str(a.film + 0.2), '-i', a.track,
                        '-af', af, '-ar', '48000', '-ac', '2', a.render], check=True)
        print(f'\nзаписан {a.render}: {a.film} с с {a.offset} с трека, затухание {a.fade_out} с')
        rep['render'] = {'file': a.render, 'offset': a.offset, 'film': a.film}

    if a.json:
        json.dump(rep, open(a.json, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    main()
