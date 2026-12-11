// motion.ts — режиссёрский набор движения nurti-motion для Remotion.
// Порт идей из Razgon 2D Studio (engine/motion.js) под React/Remotion.
// Все функции чистые: зависят только от времени t (в секундах), поэтому кадры
// рендерятся одинаково в любом порядке и параллельно.
//
// Копируй этот файл в src/lib/motion.ts проекта. Использование:
//   const frame = useCurrentFrame(); const {fps} = useVideoConfig(); const t = frame / fps;
//   const cam = camAdd(camPath(t, [[0,{z:1}],[1.2,{z:1.08,x:-40}],[3,{z:1.12,x:-60}]]), drift(t, 4, 1));
//   <AbsoluteFill style={camStyle(cam)}>...</AbsoluteFill>

import type React from 'react';

export type Cam ={x?: number; y?: number; z?: number; r?: number};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const prog = (t: number, t0: number, t1: number) => clamp((t - t0) / (t1 - t0 || 1));

// Детерминированный плавный шум (вместо Math.random)
const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};
export function noise(x: number, seed = 0): number {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  const a = hash(i + seed * 57.3), b = hash(i + 1 + seed * 57.3);
  return (a + (b - a) * u) * 2 - 1;
}

// ---------- камера ----------

// camPath: камера проходит СКВОЗЬ промежуточные ключи без остановки (непрерывная скорость,
// «волны скорости»), смягчая только начало и конец. Ключ на смысловом слове.
export function camPath(t: number, keys: [number, Cam][], o: {endEase?: number} = {}): Cam {
  const n = keys.length;
  if (n === 1) return {...keys[0][1]};
  const T0 = keys[0][0], T1 = keys[n - 1][0];
  let tt = clamp(t, T0, T1);
  const u0 = (tt - T0) / (T1 - T0 || 1);
  tt = T0 + (T1 - T0) * warpEnds(u0, o.endEase ?? 0.18);
  let i = 1;
  while (i < n - 1 && tt > keys[i][0]) i++;
  const [ta] = keys[i - 1], [tb] = keys[i], h = tb - ta || 1, u = (tt - ta) / h;
  const fields = new Set(keys.flatMap((k) => Object.keys(k[1]))) as Set<keyof Cam>;
  const out: Cam = {};
  const idx = (j: number) => Math.min(n - 1, Math.max(0, j));
  for (const f of fields) {
    const val = (j: number) => {
      for (let k = idx(j); k >= 0; k--) if (keys[k][1][f] != null) return keys[k][1][f] as number;
      return f === 'z' ? 1 : 0;
    };
    const tan = (j: number) =>
      j <= 0 || j >= n - 1 ? 0 : (val(j + 1) - val(j - 1)) / (keys[idx(j + 1)][0] - keys[idx(j - 1)][0] || 1);
    const p0 = val(i - 1), p1 = val(i), m0 = tan(i - 1) * h, m1 = tan(i) * h;
    const u2 = u * u, u3 = u2 * u;
    out[f] = (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * p1 + (u3 - u2) * m1;
  }
  return out;
}
function warpEnds(u: number, k: number) {
  if (k <= 0) return u;
  const v = 1 / (1 - k);
  if (u < k) return (v * u * u) / (2 * k);
  if (u > 1 - k) { const r = 1 - u; return 1 - (v * r * r) / (2 * k); }
  return v * (u - k / 2);
}

// travel: одно движение с разгоном, крейсером и ДЛИННЫМ торможением (как у оператора).
export function travel(t: number, t0: number, t1: number, o: {accel?: number; brake?: number} = {}) {
  const u = prog(t, t0, t1), a = o.accel ?? 0.25, b = o.brake ?? 0.4, vmax = 1 / (1 - a / 2 - b / 2);
  if (u < a) return (vmax * u * u) / (2 * a);
  if (u > 1 - b) { const r = 1 - u; return 1 - (vmax * r * r) / (2 * b); }
  return vmax * (u - a / 2);
}

// drift: медленное «дыхание» камеры на читаемых удержаниях (не тряска).
export const drift = (t: number, amp = 6, seed = 1): Cam => ({
  x: noise(t * 0.35, seed) * amp,
  y: noise(t * 0.3, seed + 4) * amp * 0.6,
  r: noise(t * 0.25, seed + 9) * amp * 0.03, // градусы
});

export const camAdd = (a: Cam, b: Cam): Cam => ({
  x: (a.x ?? 0) + (b.x ?? 0),
  y: (a.y ?? 0) + (b.y ?? 0),
  z: (a.z ?? 1) * (b.z ?? 1),
  r: (a.r ?? 0) + (b.r ?? 0),
});

// Стиль для слоя-«мира». depth > 1 — передний план (движется быстрее), < 1 — фон.
export const camStyle = (c: Cam, depth = 1): React.CSSProperties => ({
  translate: `${-(c.x ?? 0) * depth}px ${-(c.y ?? 0) * depth}px`,
  scale: String(1 + ((c.z ?? 1) - 1) * depth),
  rotate: `${(c.r ?? 0) * depth}deg`,
  transformOrigin: '50% 50%',
});

// ---------- вес и инерция ----------

// physSpring: 0 до t0, затем перелёт через 1 и успокоение. freq в Гц, damp 0..1 (меньше — живее).
export function physSpring(t: number, t0: number, o: {freq?: number; damp?: number} = {}) {
  const x = t - t0;
  if (x <= 0) return 0;
  const f = o.freq ?? 2.2, z = o.damp ?? 0.42, w = 2 * Math.PI * f, wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * x) * (Math.cos(wd * x) + ((z * w) / wd) * Math.sin(wd * x));
}

// impact: затухающий толчок + сжатие после удара. Добавляй x/y/r к камере или группе, sq — к объекту.
export function impact(t: number, tHit: number, o: {amp?: number; decay?: number; freq?: number; len?: number; squash?: number} = {}) {
  const x = t - tHit;
  if (x < 0 || x > (o.len ?? 0.7)) return {x: 0, y: 0, r: 0, sq: 0};
  const amp = (o.amp ?? 14) * Math.exp(-x * (o.decay ?? 7)), f = o.freq ?? 18;
  return {
    x: Math.sin(x * f * 6.283) * amp * 0.6,
    y: Math.cos(x * f * 5.1) * amp,
    r: Math.sin(x * f * 4.4) * amp * 0.07,
    sq: Math.exp(-x * 10) * Math.cos(x * 30) * (o.squash ?? 0.12),
  };
}
// squash & stretch вокруг точки контакта: scale = squashScale(sq)
export const squashScale = (sq: number) => `${1 + sq} ${1 - sq}`;

// ---------- хореография ----------

// Неравномерный каскад: задержки сжимаются к концу группы (читается как волна, а не метроном).
// stagger(i, n, total) → задержка i-го элемента в секундах, сумма не превышает total.
export function stagger(i: number, n: number, total = 0.3, curve = 0.7) {
  if (n <= 1) return 0;
  return total * Math.pow(i / (n - 1), curve);
}
