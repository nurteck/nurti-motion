#!/usr/bin/env python3
"""elevenlabs_tts.py — закадровый голос через ElevenLabs (решение пользователя: голос = синтез, сервис ElevenLabs).

Ключ НЕ передаётся аргументом и не пишется в файлы проекта: пользователь сам задаёт переменную окружения
ELEVENLABS_API_KEY в своём терминале (агент ключи не вводит). Каждый вызов тратит кредиты пользователя —
запускать только после его согласия на конкретный текст.

  python elevenlabs_tts.py voices                                  # список голосов аккаунта
  python elevenlabs_tts.py say --voice <voice_id> --text "..." --out public/audio/voice.wav
  python elevenlabs_tts.py say --voice <voice_id> --file vo.txt --out public/audio/voice.wav [--model eleven_multilingual_v2]
      [--stability 0.5] [--similarity 0.75] [--style 0.2] [--speed 1.0] [--lang ru]

Выход: WAV 48 кГц моно (через ffmpeg), путь — в sound.json → voiceFile.
Текст для синтеза: числа словами («сорок изделий»), паузы — знаками препинания.
Кыргызский: поддержку языка и качество проверить пробой из 2–3 фраз с ң ө ү до ролика.
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile
import urllib.request

API = "https://api.elevenlabs.io/v1"


def key():
    k = os.environ.get("ELEVENLABS_API_KEY")
    if not k:
        sys.exit("Нет ELEVENLABS_API_KEY. Пользователь задаёт его сам в терминале, например в PowerShell:\n"
                 "  $env:ELEVENLABS_API_KEY = '<ключ>'")
    return k


def req(path, body=None, accept="application/json"):
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(API + path, data=data, method="POST" if data else "GET",
                               headers={"xi-api-key": key(), "Content-Type": "application/json", "Accept": accept})
    with urllib.request.urlopen(r, timeout=120) as resp:
        return resp.read()


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("voices")
    s = sub.add_parser("say")
    s.add_argument("--voice", required=True)
    g = s.add_mutually_exclusive_group(required=True)
    g.add_argument("--text")
    g.add_argument("--file")
    s.add_argument("--out", required=True)
    s.add_argument("--model", default="eleven_multilingual_v2")
    s.add_argument("--stability", type=float, default=0.5)
    s.add_argument("--similarity", type=float, default=0.75)
    s.add_argument("--style", type=float, default=0.2)
    s.add_argument("--speed", type=float, default=1.0)
    s.add_argument("--lang", default=None, help="код языка (ru, ky…) — если модель поддерживает language_code")
    a = ap.parse_args()

    if a.cmd == "voices":
        for v in json.loads(req("/voices"))["voices"]:
            labels = ", ".join(f"{k}={val}" for k, val in (v.get("labels") or {}).items())
            print(f"{v['voice_id']}  {v['name']}  {labels}")
        return

    text = a.text if a.text else open(a.file, encoding="utf-8").read().strip()
    body = {"text": text, "model_id": a.model,
            "voice_settings": {"stability": a.stability, "similarity_boost": a.similarity, "style": a.style,
                               "use_speaker_boost": True, "speed": a.speed}}
    if a.lang:
        body["language_code"] = a.lang
    mp3 = req(f"/text-to-speech/{a.voice}?output_format=mp3_44100_192", body, accept="audio/mpeg")
    with tempfile.NamedTemporaryFile(suffix=".mp3", delete=False) as f:
        f.write(mp3)
        tmp = f.name
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-ar", "48000", "-ac", "1", a.out], check=True)
    os.remove(tmp)
    words = len(text.split())
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", a.out],
                               capture_output=True, text=True).stdout or 0)
    print(f"wrote {a.out}: {dur:.2f} s, {words} слов, {words / dur if dur else 0:.2f} слов/с")


if __name__ == "__main__":
    main()
