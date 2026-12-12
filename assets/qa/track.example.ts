// Для scripts/qa/hero-track.mjs: где герой и что поверх него — из тех же функций, что двигают ролик.
import {HANDOFF, projectRing} from '../film/World3D';
import {cardBox, heroState, MSG, T} from '../film/Film';

const R_RING = 0.94; // внешний радиус кольца, ед.
const rect = (label: string, cx: number, cy: number, w: number, h: number) => ({label, x: cx - w / 2, y: cy - h / 2, w, h});

export const track = {
  width: 1080, height: 1920, fps: 30, duration: 20,
  hero: (t: number) => {
    if (t < HANDOFF) {
      const p = projectRing(t);
      return {x: p.x, y: p.y, r: R_RING * p.pxPerUnit, visible: true};
    }
    if (t >= T.fold) return {x: 0, y: 0, r: 0, visible: false}; // кольцо стало точкой строки
    const s = heroState(t);
    return {x: s.x, y: s.y, r: R_RING * s.ppu, visible: true};
  },
  occluders: (t: number) => {
    const out = [];
    if (t < HANDOFF) { const b = cardBox(t); out.push(rect('карточка', b.x, b.y, b.w, b.h)); }
    if (t > -0.6 && t < 3.1) out.push({label: 'заголовок 1', x: 84, y: 300, w: 560, h: 290});
    if (t > 5.2 && t < 7.2) out.push({label: 'заголовок 2', x: 84, y: 300, w: 640, h: 140});
    return out;
  },
  texts: (t: number) => {
    const out = [];
    if (t < T.fold) { const b = cardBox(t); out.push(rect('карточка', b.x, b.y, b.w, b.h)); }
    if (t > 12.4 && t < 15.9) out.push(rect('Итог дня', MSG.x, MSG.y, MSG.w, MSG.h));
    if (t > 13.5 && t < 15.5) out.push({label: 'заголовок 3', x: 84, y: 300, w: 760, h: 230});
    return out;
  },
};
