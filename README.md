# nurti-motion

Скилл Claude Code: агент-моушн-дизайнер. Делает промо, Reels/Shorts, объясняющие и продуктовые (SaaS) ролики, интро и титры кодом в Remotion: бриф → сценарий → концепции → раскадровка → стиль-кадры → сборка → звук → проверка → MP4.

Только код: никакой генерации картинок и видео нейросетями.

## Установка

```
git clone https://github.com/nurteck/nurti-motion ~/.claude/skills/nurti-motion
```

Вызов: `/nurti-motion <бриф>`, `/nurti-motion script <бриф>`, `/nurti-motion hooks <тема>`, `/nurti-motion edit <путь>`, `/nurti-motion render <путь>`.

## Состав

- `SKILL.md` — процесс и правила
- `references/script/` — сценарист: процесс, структуры, крючки, формат сценария, ИИ-штампы, психология, голос
- `scripts/check_script.py` — автопроверка сценария
- `references/` — справочники (грамматика ролика, планка качества, критик, 3D, звук, форматы, Remotion)
- `assets/` — `motion.ts`, `KineticText.tsx`, `glass/` (CSS 3D-стекло, точная камера), `gold/` (золото three.js), каркас проекта
- `scripts/audio/` — локальная генерация музыки и SFX, сведение в −14 LUFS
- `scripts/qa/` — проверки: замершее время, громкость, контраст, текст, биты

## Сторонние материалы

`references/vendor/`, `assets/vendor/` и часть `scripts/qa/` — из открытых проектов под MIT (тексты лицензий рядом):
[echris6/motion-video-kit](https://github.com/echris6/motion-video-kit),
[noamdorr/saas-product-demo-video](https://github.com/noamdorr/saas-product-demo-video),
[coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills).
`scripts/audio/` — из Razgon 2D Studio.
