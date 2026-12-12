#!/usr/bin/env bash
# safe-zones.sh — контактный лист с линиями безопасных зон 9:16 (верх 260, низ 400, справа 150, слева 60).
# Глазами видно, что текст, цифры и герой не уходят под интерфейс Reels/Shorts/TikTok.
# Использование: bash safe-zones.sh video.mp4 [out.png] [кадров_в_секунду=2]
set -euo pipefail
IN="$1"; OUT="${2:-${IN%.*}-safe.png}"; FPS="${3:-2}"
W=$(ffprobe -v error -select_streams v:0 -show_entries stream=width -of csv=p=0 "$IN")
H=$(ffprobe -v error -select_streams v:0 -show_entries stream=height -of csv=p=0 "$IN")
T=260; B=$((H-400)); R=$((W-150)); L=60
# шрифт для таймкода (Windows: Arial; иначе — fontconfig)
FONT=""; [ -f /c/Windows/Fonts/arial.ttf ] && FONT=":fontfile='C\\:/Windows/Fonts/arial.ttf'"
N=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$IN" | awk -v f="$FPS" '{print int($1*f)+1}')
COLS=8; ROWS=$(( (N + COLS - 1) / COLS ))
ffmpeg -v error -y -i "$IN" -vf "fps=$FPS,drawbox=x=0:y=0:w=iw:h=$T:c=red@0.18:t=fill,drawbox=x=0:y=$B:w=iw:h=ih-$B:c=red@0.18:t=fill,drawbox=x=$R:y=0:w=iw-$R:h=ih:c=red@0.18:t=fill,drawbox=x=0:y=0:w=$L:h=ih:c=red@0.18:t=fill,drawtext=text='%{pts\:hms}'${FONT}:x=12:y=12:fontsize=44:fontcolor=white:box=1:boxcolor=black@0.5,scale=216:-1,tile=${COLS}x${ROWS}" -frames:v 1 "$OUT"
echo "$OUT ($N кадров, красное — вне безопасной зоны)"
