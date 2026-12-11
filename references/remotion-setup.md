# Remotion: проект, код, рендер

Глубокая документация по API — в скилле `remotion-best-practices` (и `remotion-markup`, `remotion-render`, `remotion-captions`). Если он доступен, подгружай нужный справочник оттуда: API Remotion меняется, а там актуальная версия. Здесь — рабочий минимум и соглашения nurti-motion.

## Где создавать проект

`<рабочая папка>/<короткое-имя-ролика>/`, или папка, которую назвал пользователь. Нужен Node.js 18+.

```bash
npx create-video@latest --yes --blank <имя-ролика>
cd <имя-ролика>
npm i
```
Если флаги мастера поменялись — `npx create-video@latest --help` или справочник `remotion-create`.

Пакеты ставь по необходимости, через `npx remotion add` (версии совпадут с `remotion`):
```bash
npx remotion add @remotion/media         # <Audio>, <Video>
npx remotion add @remotion/google-fonts
npx remotion add @remotion/transitions
npx remotion add @remotion/motion-blur
npx remotion add @remotion/effects        # цветокор, виньетка, зерно, glow, blur
npx remotion add @remotion/shapes
npx remotion add @remotion/paths          # рисование обводкой, морфинг путей
```

## Структура

```
sound.json            план звука (sound.md)
src/
  Root.tsx            регистрация <Composition> (id, размер, fps, длительность, defaultProps)
  Video.tsx           сцены через <TransitionSeries> / <Sequence> + <Audio> саундтрека
  theme.ts            палитра, шрифты, кривые, тайминги — единый источник стиля
  lib/motion.ts       ← assets/motion.ts скилла
  components/         KineticText.tsx (← assets/), LogoReveal, LowerThird, ...
  scenes/             одна сцена = один файл (Hook.tsx, Problem.tsx, ...)
public/
  audio/soundtrack.wav
  (лого, скриншоты, фото, голос пользователя)
```

Скопируй ассеты скилла:
```bash
mkdir -p src/lib src/components
cp ~/.claude/skills/nurti-motion/assets/motion.ts src/lib/motion.ts
cp ~/.claude/skills/nurti-motion/assets/KineticText.tsx src/components/KineticText.tsx
```

## Правила кода

- Всё движение от `useCurrentFrame()` + `interpolate()` / `Easing` / функций motion.ts. CSS transition/animation и Tailwind-анимации не рендерятся. Никаких `Math.random()`, `Date.now()`, `setTimeout` — используй `noise()` из motion.ts или `random(seed)` из `remotion`.
- `interpolate(..., {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})` почти всегда.
- Тайминги через `fps` из `useVideoConfig()` (`2 * fps`), не магическими кадрами.
- `useCurrentFrame()` — в самом маленьком компоненте, которому он нужен.
- Свойства `scale`, `translate`, `rotate` вместо строки `transform`; интерполяции — прямо в `style`, чтобы их можно было править в Studio.
- Ассеты через `staticFile()`. Звук и видео — `<Audio>`, `<Video>` из `@remotion/media`; картинки — `<Img>` или `<CanvasImage>` из `remotion`.
- Шрифты: `loadFont()` из `@remotion/google-fonts/<Font>` с `subsets: ['cyrillic', 'latin']` для русского.
- Тексты, цвета, лого — в `defaultProps` со схемой zod: пользователь правит их в Studio без кода, и легко сделать серию роликов.
- Один ролик в нескольких форматах: раскладка от `width`/`height` из `useVideoConfig()`, отдельные `<Composition>` с разными размерами.
- Длительность композиции = сумма сцен − длительность переходов. Считай в коде.

## Переходы

`<TransitionSeries>` из `@remotion/transitions`: `fade`, `slide({direction})`, `wipe`, `flip`, `clockWipe`; тайминг `springTiming({config:{damping:200}, durationInFrames})` или `linearTiming`. `motionBlur={{shutterAngle: 180, samples: 16}}` на быстрых переходах.

Наши переходы из storyboard.md:
- **whip** — `slide` + `motionBlur` + SFX `whoosh`, 0.3–0.4 с.
- **push** — `slide` со `springTiming`, 0.45–0.6 с.
- **маска / iris** — кастомная presentation или `clipPath: circle(R at x y)`, где R растёт от формы из сцены А.
- **match cut** — не presentation: общий элемент анимируется поверх стыка (`<TransitionSeries.Overlay>` или общий слой над сценами), совпадая позицией и масштабом в обеих.
- **smash** — склейка + 1–2 кадра белого `<AbsoluteFill>` + `impact()` на камере + SFX `impact`.

## Эффекты

`@remotion/effects` (prop `effects` у `<Img>`, `<CanvasImage>`, `<Video>`, фигур `@remotion/shapes`; для обычных div — обернуть в `<HtmlInCanvas>`): `colorCorrection`, `vignette`, `noise`, `glow`, `lightLeak`, `zoomBlur`, `chromaticAberration`, `halftone`, `paper`, `scanlines` и др. Подробности — `effects.md` в remotion-markup. Умеренно: эффект должен служить идее.

Motion blur внутри сцены: `<HtmlInCanvasMotionBlur width height samples shutterAngle>`.

## Превью

```bash
npx remotion studio
```
Открой адрес Studio (обычно http://localhost:3000) во встроенном браузере, чтобы пользователь видел ролик и мог править.

Рендер, контактные листы и проверка — в review-and-export.md.

## Лицензия Remotion

Бесплатно для частных лиц и компаний до 3 человек. Для компании больше — нужна лицензия (remotion.pro); упомяни это пользователю.

## Стекло и 3D (стиль myskal v6)

```bash
mkdir -p src/components/glass src/components/gold
cp ~/.claude/skills/nurti-motion/assets/glass/* src/components/glass/
cp ~/.claude/skills/nurti-motion/assets/gold/* src/components/gold/
npm i three@0.181.0 @types/three@0.181.0
```
Шрифт: `import {loadFont} from '@remotion/google-fonts/Onest'; loadFont('normal', {weights: ['500','700','800'], subsets: ['cyrillic','cyrillic-ext','latin']})`. Рендер со сценами three.js: `--gl=angle`.

## Каркас для продуктовых/SaaS-роликов (saas-demo, MIT)

`assets/vendor/saas-demo/scaffold/` — готовый проект Remotion с центральным тайминг-файлом и инструментами:
- `src/timing.ts` — все сцены и события в одном месте (кадры, биты, обрезка звука); `src/scene-frames.ts` — привязка событий к ближайшему биту; `src/Master.tsx` — сборка сцен + звук; `src/SubClock.tsx` — честный моушн-блюр под-кадрами.
- Компоненты: `Cursor` (курсор с дугой и кликом), `TypedText` (набор текста), `MaskReveal` (раскрытие маской), `PopIn`, `ZoomPunch`, `Sfx`. Дополнительно в `extra-components/`: `Counter`, `Title`, `Stage`, `Marker`, `DebugClickTargets` (рисует зоны клика для проверки), `MasterVertical` (9:16 из 16:9), `BRollLayer`, схематичные UI-панели.
- `tools/`: `stills.mjs` (много кадров за один бандл + лист), `dump-timing.mjs`, `sheets.py` (контактный лист и полосы склеек), `jerk.py` (отчёт о резких скачках), `mb/` (моушн-блюр накоплением).

Как использовать: скопировать `scaffold/` в папку проекта, `npm install`, свои стили — в `src/theme.ts`, наши `motion.ts`/`KineticText.tsx` — в `src/lib/`. Версии пакетов в `package.json` закреплены (4.0.532); если нужна новее — `npx remotion upgrade` в проекте. Совместимо с нашей структурой: сцены в `src/scenes/`.

Перед сборкой UI-сцен — `vendor/saas-demo/cursor-math.md` и `click-positioning.md` (как посчитать, куда целиться курсором без измерения DOM в рендере); при странном поведении — `vendor/saas-demo/gotchas.md` по симптому.
