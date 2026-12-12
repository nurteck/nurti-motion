#!/usr/bin/env node
// hero-track.mjs — проверка «герой в кадре» и «текст в безопасной зоне» по ВСЕМ кадрам, без рендера.
//
// Проект описывает героя и важные прямоугольники чистыми функциями времени в src/qa/track.ts
// (те же функции, что двигают сцену — не копия):
//   export const track = {
//     width: 1080, height: 1920, fps: 30, duration: 20,
//     hero: (t) => ({x, y, r, visible}),              // центр и радиус героя на экране, px
//     occluders: (t) => [{label, x, y, w, h}],         // что лежит ПОВЕРХ героя в этот момент
//     texts: (t) => [{label, x, y, w, h}],             // текст/цифры, которые должны быть в безопасной зоне
//   };
// Запуск (из папки проекта, нужен esbuild из node_modules проекта — он есть в Remotion):
//   node ~/.claude/skills/nurti-motion/scripts/qa/hero-track.mjs [--track src/qa/track.ts] [--min 0.07] [--json out.json]
// Безопасные зоны по умолчанию для 9:16 Reels/Shorts/TikTok: верх 260, низ 400, справа 150, слева 60 (--safe 260,400,150,60).
// Ошибки (exit 1): герой вне кадра или за краем больше чем на 35 %; герой меньше --min ширины кадра; герой закрыт > 40 %.
// Предупреждения: центр героя в небезопасной зоне; текст выходит за безопасную зону; ошибки короче --grace кадров (4).
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const args = process.argv.slice(2);
const opt = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : d;
};
const proj = process.cwd();
const trackFile = path.resolve(proj, opt('--track', 'src/qa/track.ts'));
const minFrac = parseFloat(opt('--min', '0.07'));
const grace = parseInt(opt('--grace', '4')); // ошибки короче стольких кадров — пролёт, а не потеря (становятся предупреждениями)
const [sTop, sBottom, sRight, sLeft] = opt('--safe', '260,400,150,60').split(',').map(Number);

const req = createRequire(path.join(proj, 'package.json'));
const esbuild = req('esbuild');
const out = path.join(os.tmpdir(), `hero-track-${process.pid}.mjs`);
await esbuild.build({
  entryPoints: [trackFile], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error',
  packages: 'external', jsx: 'automatic', loader: {'.png': 'empty', '.jpg': 'empty', '.hdr': 'empty', '.wav': 'empty', '.mp3': 'empty'},
  absWorkingDir: proj,
});
// внешние пакеты резолвятся из node_modules проекта
const tmpIn = path.join(proj, `.hero-track-${process.pid}.mjs`);
fs.copyFileSync(out, tmpIn);
let mod;
try {
  mod = await import(pathToFileURL(tmpIn).href);
} finally {
  fs.rmSync(tmpIn, {force: true});
  fs.rmSync(out, {force: true});
}
const tr = mod.track;
if (!tr) throw new Error('src/qa/track.ts должен экспортировать const track');
const W = tr.width, H = tr.height, fps = tr.fps, N = Math.round(tr.duration * fps);
const safe = {x0: sLeft, y0: sTop, x1: W - sRight, y1: H - sBottom};

const circleOutside = (x, y, r) => {
  // доля площади круга вне кадра (сеткой 15×15)
  let o = 0, n = 0;
  for (let i = 0; i < 15; i++) for (let j = 0; j < 15; j++) {
    const px = x - r + (2 * r * (i + 0.5)) / 15, py = y - r + (2 * r * (j + 0.5)) / 15;
    if ((px - x) ** 2 + (py - y) ** 2 > r * r) continue;
    n++;
    if (px < 0 || px > W || py < 0 || py > H) o++;
  }
  return n ? o / n : 0;
};
const covered = (h, rects) => {
  const bx0 = h.x - h.r, by0 = h.y - h.r, bx1 = h.x + h.r, by1 = h.y + h.r;
  let best = {k: 0, label: ''};
  for (const q of rects) {
    const ix = Math.max(0, Math.min(bx1, q.x + q.w) - Math.max(bx0, q.x));
    const iy = Math.max(0, Math.min(by1, q.y + q.h) - Math.max(by0, q.y));
    const k = (ix * iy) / ((bx1 - bx0) * (by1 - by0) || 1);
    if (k > best.k) best = {k, label: q.label};
  }
  return best;
};

const issues = []; // {kind, level, frame, note}
for (let f = 0; f <= N; f++) {
  const t = f / fps;
  const h = tr.hero?.(t);
  if (h && h.visible) {
    const out = circleOutside(h.x, h.y, h.r);
    if (out > 0.35) issues.push({kind: 'герой за кадром', level: 'error', frame: f, note: `${Math.round(out * 100)} % вне кадра`});
    if (2 * h.r < minFrac * W) issues.push({kind: 'герой мелкий', level: 'error', frame: f, note: `${Math.round(2 * h.r)} px < ${Math.round(minFrac * W)}`});
    const c = covered(h, tr.occluders?.(t) ?? []);
    if (c.k > 0.4) issues.push({kind: 'герой закрыт', level: 'error', frame: f, note: `${c.label} ${Math.round(c.k * 100)} %`});
    if (out <= 0.35 && (h.x < safe.x0 || h.x > safe.x1 || h.y < safe.y0 || h.y > safe.y1)) issues.push({kind: 'герой в краевой зоне', level: 'warn', frame: f, note: `центр ${Math.round(h.x)},${Math.round(h.y)}`});
  }
  for (const q of tr.texts?.(t) ?? []) {
    const bad = [];
    if (q.y < safe.y0) bad.push(`верх ${Math.round(safe.y0 - q.y)}`);
    if (q.y + q.h > safe.y1) bad.push(`низ ${Math.round(q.y + q.h - safe.y1)}`);
    if (q.x + q.w > safe.x1) bad.push(`право ${Math.round(q.x + q.w - safe.x1)}`);
    if (q.x < safe.x0) bad.push(`лево ${Math.round(safe.x0 - q.x)}`);
    if (bad.length) issues.push({kind: `текст «${q.label}» за безопасной зоной`, level: 'warn', frame: f, note: bad.join(', ') + ' px'});
  }
}

// склейка подряд идущих кадров
const groups = [];
for (const i of issues) {
  const g = groups.find((g) => g.kind === i.kind && g.level === i.level && g.last === i.frame - 1);
  if (g) { g.last = i.frame; g.notes.push(i.note); } else groups.push({kind: i.kind, level: i.level, first: i.frame, last: i.frame, notes: [i.note]});
}
for (const g of groups) if (g.level === 'error' && g.last - g.first + 1 < grace) { g.level = 'warn'; g.kind += ' (коротко)'; }
const fmt = (f) => (f / fps).toFixed(2);
const errs = groups.filter((g) => g.level === 'error'), warns = groups.filter((g) => g.level === 'warn');
console.log(`Кадров: ${N + 1}. Безопасная зона: x ${safe.x0}–${safe.x1}, y ${safe.y0}–${safe.y1}.`);
for (const [name, list] of [['ОШИБКИ', errs], ['Предупреждения', warns]]) {
  console.log(`\n${name}: ${list.length ? '' : 'нет'}`);
  for (const g of list) console.log(`  ${fmt(g.first)}–${fmt(g.last)} с (${g.last - g.first + 1} кадр.) · ${g.kind} · ${g.notes[0]}${g.notes.length > 1 ? ' … ' + g.notes[g.notes.length - 1] : ''}`);
}
const j = opt('--json');
if (j) fs.writeFileSync(j, JSON.stringify({safe, groups}, null, 1));
process.exit(errs.length ? 1 : 0);
