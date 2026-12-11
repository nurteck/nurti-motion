// KineticText.tsx — кинетическая типографика nurti-motion для Remotion.
// Буквы (или слова) действуют по отдельности и садятся в чистую читаемую строку.
// Режимы: drop (главный заголовок), rise (подписи, вторичные строки, выезд из-под маски),
// slam (вердикты и акценты — в паре с impact() на камере и SFX hit/impact),
// spread (широкое раскрытие), type (печать),
// blur (буквы проявляются из размытия со сдвигом — премиальные заголовки-главы, как в myskal v6;
//       уход тоже через размытие, по буквам).
// Копируй в src/components/KineticText.tsx, motion.ts — в src/lib/motion.ts.

import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {physSpring} from '../lib/motion';

type Mode = 'drop' | 'rise' | 'slam' | 'spread' | 'type' | 'blur';

export const KineticText: React.FC<{
  text: string;
  start?: number; // секунды от начала Sequence
  mode?: Mode;
  by?: 'char' | 'word';
  stagger?: number; // секунды между единицами
  out?: number | null; // секунда начала ухода (null — не уходит)
  freq?: number;
  damp?: number;
  style?: React.CSSProperties; // шрифт, размер, цвет, трекинг
}> = ({text, start = 0, mode = 'drop', by = 'char', stagger = 0.035, out = null, freq = 2.4, damp = 0.45, style}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps - start;
  const units = by === 'word' ? text.split(/(\s+)/) : [...text];
  const fade = out != null && mode !== 'blur' ? 1 - Math.min(1, Math.max(0, (frame / fps - out) / 0.3)) : 1;
  const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
  const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
  const size = typeof style?.fontSize === 'number' ? style.fontSize : 72;

  let k = 0;
  return (
    <div style={{display: 'inline-flex', whiteSpace: 'pre', ...style}}>
      {units.map((u, i) => {
        if (/^\s+$/.test(u)) return <span key={i}>{u}</span>;
        const ti = t - k++ * stagger;
        const s = physSpring(ti, 0, {freq, damp});
        const a = Math.min(1, Math.max(0, ti / 0.12)) * fade;
        let dx = 0, dy = 0, sc = 1, rot = 0, blur = 0, op = a;
        if (mode === 'drop') { dy = -(1 - s) * size * 1.4; rot = (1 - s) * (i % 2 ? 14 : -14); }
        else if (mode === 'rise') dy = (1 - s) * size * 1.0;
        else if (mode === 'slam') { sc = 2.6 + (1 - 2.6) * Math.min(1.2, Math.max(0, s)); rot = (1 - s) * 7; }
        else if (mode === 'spread') dx = (i - units.length / 2) * size * 0.25 * (1 - s);
        else if (mode === 'type') sc = 0.6 + 0.4 * Math.min(1, Math.max(0, s));
        else if (mode === 'blur') {
          const e = easeOut(ti / 0.45); // вход 0.45 с на букву
          const o = out != null ? easeOut((frame / fps - out - (k - 1) * stagger * 0.6) / 0.35) : 0;
          dx = (1 - e) * size * 0.35 - o * size * 0.2;
          blur = (1 - e) * size * 0.16 + o * size * 0.16;
          op = clamp01(ti / 0.2) * (1 - o);
        }
        const glyph = (
          <span style={{display: 'inline-block', opacity: op, translate: `${dx}px ${dy}px`, scale: String(sc), rotate: `${rot}deg`, filter: blur > 0.05 ? `blur(${blur}px)` : undefined}}>
            {u}
          </span>
        );
        // rise выезжает из-под невидимой линии (маска)
        return mode === 'rise' ? (
          <span key={i} style={{display: 'inline-block', overflow: 'hidden', paddingBottom: '0.08em'}}>{glyph}</span>
        ) : (
          <React.Fragment key={i}>{glyph}</React.Fragment>
        );
      })}
    </div>
  );
};
