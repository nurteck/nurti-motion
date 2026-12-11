#!/usr/bin/env python3
"""Проверка script.md (формат references/script/script-format.md).

Считает по каждой сцене: длительность, слова текста на экране, слова голоса,
окно чтения, длину строк; ищет ИИ-обороты и запрещённую пунктуацию.

    python check_script.py path/to/script.md [--vo-wps 2.7] [--strict]

Выход 1, если есть ошибки (с --strict ещё и предупреждения).
"""
import argparse
import re
import sys

SCENE = re.compile(r"^###\s*(\d+)\s*[·|.\-]\s*(\d+):(\d{2}(?:[.,]\d+)?)\s*[–\-]\s*(\d+):(\d{2}(?:[.,]\d+)?)")
FIELD = re.compile(r"^\s*[-*]\s*(Текст на экране|Голос)\s*:\s*(.*)$", re.I)
QUOTED = re.compile(r"«([^»]+)»")
TAG = re.compile(r"\[(утверждено|черновик)\]", re.I)

AI_PATTERNS = [
    (r"\bне просто\b[^.]{0,40}\b(а|это)\b", "контраст «не просто X, а Y»"),
    (r"(^|[.!?]\s+)Это не\b[^.]{0,40}\.\s*Это\b", "контраст «Это не X. Это Y»"),
    (r"\bне\s+\w+\s*,\s*а\s+\w+", "антитеза «не X, а Y» (проверь: допустима, только если X реально утверждают)"),
    (r"\bбез\s+\w+\s*,\s*без\s+\w+", "список отрицаний «без X, без Y»"),
    (r"\?\s*[А-ЯЁA-Z][^?]{0,30}(есть|решение|выход)", "риторический вопрос + ответ"),
    (r"(секрет|ответ|решение)\s+прост\w*\s*:", "двоеточие-разоблачение"),
    (r"нов\w+ уров\w+", "штамп «новый уровень»"),
    (r"революци\w+|инновац\w+|бесшовн\w+|экосистем\w+|трансформ\w+", "штамп-прилагательное"),
    (r"раскро\w+ (свой |ваш )?потенциал|откройте для себя|в современном мире|в эпоху", "штамп"),
    (r"\bпредставляем\b|давайте разбер", "штамп открытия"),
    (r"просто и удобно|легко и быстро|быстро и просто|вс[её] в одном|будущее уже здесь", "штамп"),
    (r"\bосуществля\w+|\bявляется\b|\bданн(ый|ая|ое|ые)\b|\bв рамках\b|\bв целях\b|обеспечивает возможность", "канцелярит"),
    (r"\b(мощн|умн|идеальн|уникальн|эффективн)\w*", "пустое прилагательное (убери или докажи)"),
]
PUNCT = [
    (r"[\"“”„]", "лапки вместо «ёлочек»"),
    (r"!{2,}|\?{2,}", "двойной ! или ?"),
]


def secs(m, s):
    return int(m) * 60 + float(s.replace(",", "."))


def words(t):
    return len(re.findall(r"[\wёЁ%₽$€+\-]+", t, re.U))


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass
    ap = argparse.ArgumentParser()
    ap.add_argument("path")
    ap.add_argument("--vo-wps", type=float, default=2.7, help="скорость речи, слов/с (2.0 спокойно … 3.3 быстро)")
    ap.add_argument("--strict", action="store_true")
    a = ap.parse_args()
    text = open(a.path, encoding="utf-8").read()
    lines = text.splitlines()

    scenes, cur = [], None
    for ln in lines:
        m = SCENE.match(ln.strip())
        if m:
            cur = {"n": int(m.group(1)), "t0": secs(m.group(2), m.group(3)), "t1": secs(m.group(4), m.group(5)),
                   "screen": [], "voice": [], "tags": 0, "untagged": 0}
            scenes.append(cur)
            continue
        if ln.startswith("## ") and cur is not None:
            cur = None
        if cur is None:
            continue
        f = FIELD.match(ln)
        if f:
            kind, val = f.group(1).lower(), f.group(2)
            if val.strip() in ("—", "-", ""):
                continue
            if kind.startswith("текст"):
                q = QUOTED.findall(val) or [TAG.sub("", val).strip(" *")]
                cur["screen"] += [x.strip() for x in q if x.strip()]
                if TAG.search(val):
                    cur["tags"] += 1
                else:
                    cur["untagged"] += 1
            else:
                cur["voice"].append(TAG.sub("", val).strip(" *«»"))

    errors, warns = [], []
    if not scenes:
        print("Не найдено ни одной сцены формата «### 1 · 0:00–0:03 · ...». Проверь script-format.md.")
        return 1

    print(f"{'#':>3} {'время':>11} {'дл,с':>5} {'экран сл':>8} {'сл/с':>5} {'голос сл':>8} {'нужно,с':>7}")
    tot_screen = tot_voice = 0
    prev_end = None
    for s in scenes:
        d = s["t1"] - s["t0"]
        sw = sum(words(x) for x in s["screen"])
        vw = sum(words(x) for x in s["voice"])
        tot_screen += sw
        tot_voice += vw
        need = 0.4 * sw + 1.0 if sw else 0
        vneed = vw / a.vo_wps if vw else 0
        wps = sw / d if d > 0 else 0
        print(f"{s['n']:>3} {s['t0']:>5.1f}-{s['t1']:<5.1f} {d:>5.1f} {sw:>8} {wps:>5.1f} {vw:>8} {max(need, vneed):>7.1f}")
        tag = f"сцена {s['n']}"
        if d <= 0:
            errors.append(f"{tag}: конец раньше начала")
        if prev_end is not None and abs(s["t0"] - prev_end) > 0.05:
            warns.append(f"{tag}: разрыв/наложение по времени с предыдущей ({prev_end:.2f} → {s['t0']:.2f})")
        prev_end = s["t1"]
        if d > 0 and wps > 4.5:
            errors.append(f"{tag}: {wps:.1f} слов/с на экране (> 4.5) — сократи текст или удлини сцену")
        elif d > 0 and wps > 4.0:
            warns.append(f"{tag}: {wps:.1f} слов/с на экране (норма ≤ 4)")
        if sw and d < need - 0.05:
            warns.append(f"{tag}: окно чтения {need:.1f} с, а сцена {d:.1f} с (если текст не переходит в следующую сцену)")
        if vw and d < vneed - 0.05:
            errors.append(f"{tag}: голос {vw} сл ≈ {vneed:.1f} с при {a.vo_wps} сл/с не влезает в {d:.1f} с")
        for x in s["screen"]:
            if words(x) > 12:
                warns.append(f"{tag}: строка «{x[:40]}…» — {words(x)} слов (заголовок ≤ 12)")
        if s["untagged"]:
            warns.append(f"{tag}: текст без пометки [утверждено]/[черновик]")

    total = scenes[-1]["t1"] - scenes[0]["t0"]
    print(f"\nИтого: {total:.1f} с, сцен {len(scenes)}, средняя сцена {total/len(scenes):.2f} с, "
          f"слов на экране {tot_screen} ({tot_screen/total:.2f} сл/с), слов голоса {tot_voice}")
    if total > 0 and len(scenes) / total * 30 < 8:
        warns.append(f"мало сцен: {len(scenes)/total*30:.1f} на 30 с (ориентир 10–15) — проверь, нет ли «слайдов»")

    # ИИ-обороты по всему тексту на экране и голосу
    corpus = []
    for s in scenes:
        corpus += [(s["n"], x) for x in s["screen"] + s["voice"]]
    for n, x in corpus:
        for pat, why in AI_PATTERNS:
            if re.search(pat, x, re.I | re.U):
                warns.append(f"сцена {n}: {why}: «{x[:60]}»")
        for pat, why in PUNCT:
            if re.search(pat, x):
                warns.append(f"сцена {n}: {why}: «{x[:60]}»")
        if x.count("—") + x.count("–") > 1:
            warns.append(f"сцена {n}: больше одного тире в строке: «{x[:60]}»")
    facts = re.findall(r"\[нужен факт[^\]]*\]", text)

    print()
    for e in errors:
        print("ОШИБКА  ", e)
    for w in warns:
        print("ВНИМАНИЕ", w)
    if facts:
        print(f"\nОткрытых [нужен факт]: {len(facts)} — вынеси в вопросы пользователю")
    if not errors and not warns:
        print("Чисто.")
    return 1 if errors or (a.strict and warns) else 0


if __name__ == "__main__":
    sys.exit(main())
