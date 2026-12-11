// Glass.tsx — премиальный «стеклянный» CSS 3D-набор (стиль myskal v6), без WebGL.
//   <Stage3D>     — сцена с перспективой; внутри всё в 3D.
//   <Node3D>      — элемент с позой (камера/мир/группа). Позы те же, что передаёшь в project().
//   <GlassPlate>  — толстая стеклянная плита: передняя грань с интерфейсом, торец из слоёв-колец, мягкая тень.
//   <TileField>   — поле плавающих стеклянных плиток-иконок с глубиной резкости (фон открытия).
//   <LensReveal>  — круглая «линза»-портал: внутри уже следующая сцена, круг растёт и открывает её.
// Копируй папку в src/components/glass/. Все значения — от кадра, никакого Math.random.

import React from 'react';
import {random} from 'remotion';
import {Pose, poseCss} from './space3d';

export const Stage3D: React.FC<{perspective?: number; style?: React.CSSProperties; children: React.ReactNode}> = ({
  perspective = 2200,
  style,
  children,
}) => (
  <div style={{position: 'absolute', inset: 0, perspective, perspectiveOrigin: '50% 50%', overflow: 'hidden', ...style}}>
    <div style={{position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, transformStyle: 'preserve-3d'}}>{children}</div>
  </div>
);

export const Node3D: React.FC<{pose: Pose; children?: React.ReactNode}> = ({pose, children}) => (
  <div style={{position: 'absolute', left: 0, top: 0, width: 0, height: 0, transformStyle: 'preserve-3d', transform: poseCss(pose)}}>
    {children}
  </div>
);

export type GlassTheme = {
  face: string; // заливка лица (полупрозрачная)
  edgeLight: string; // светлый край торца
  edgeDark: string; // тёмный край торца
  shadow: string; // цвет тени
  rim: string; // тонкий блик по контуру
};

export const IVORY: GlassTheme = {
  face: 'linear-gradient(160deg, rgba(255,253,248,0.92), rgba(250,243,230,0.86))',
  edgeLight: '#f3e8d4',
  edgeDark: '#d9c7a6',
  shadow: 'rgba(120, 90, 40, 0.22)',
  rim: 'rgba(255,255,255,0.9)',
};

/**
 * Плита с толщиной. Торец — `layers` копий контура со сдвигом по Z (дешёвый настоящий объём,
 * правильно поворачивается вместе с плитой). Лицо — children (интерфейс) на z = 0.
 * pose — поза плиты в родителе; передай ту же позу в project(), чтобы попадать в её кнопки.
 */
export const GlassPlate: React.FC<{
  w: number;
  h: number;
  pose?: Pose;
  radius?: number;
  depth?: number; // толщина, px
  layers?: number; // сколько слоёв торца (8–16)
  theme?: GlassTheme;
  shadow?: boolean;
  children?: React.ReactNode;
}> = ({w, h, pose = {}, radius = 44, depth = 28, layers = 12, theme = IVORY, shadow = true, children}) => {
  const box: React.CSSProperties = {position: 'absolute', left: -w / 2, top: -h / 2, width: w, height: h, borderRadius: radius};
  return (
    <Node3D pose={pose}>
      {shadow && (
        <div
          style={{
            ...box,
            transform: `translateZ(${-depth - 40}px) translateY(${depth * 1.6}px) scale(0.96)`,
            background: theme.shadow,
            filter: `blur(${depth * 1.8}px)`,
          }}
        />
      )}
      {Array.from({length: layers}, (_, i) => {
        const t = i / (layers - 1);
        return (
          <div
            key={i}
            style={{
              ...box,
              transform: `translateZ(${-depth * (1 - t)}px)`,
              background: i === 0 ? theme.edgeDark : `color-mix(in srgb, ${theme.edgeLight} ${Math.round(t * 100)}%, ${theme.edgeDark})`,
            }}
          />
        );
      })}
      <div
        style={{
          ...box,
          transform: 'translateZ(0.5px)',
          background: theme.face,
          boxShadow: `inset 0 1.5px 0 ${theme.rim}, inset 0 -1px 0 rgba(0,0,0,0.04)`,
          overflow: 'hidden',
        }}
      >
        {children}
      </div>
    </Node3D>
  );
};

/** Фон-поле плиток. depth-of-field: дальние мельче и размытее. frame двигает поле медленным дрейфом. */
export const TileField: React.FC<{
  frame: number;
  count?: number;
  width: number;
  height: number;
  seed?: string;
  focusZ?: number; // плоскость резкости
  drift?: number; // px/кадр по z (наезд)
  tile?: (i: number) => React.ReactNode; // содержимое плитки (по умолчанию тёплая точка)
}> = ({frame, count = 46, width, height, seed = 'tiles', focusZ = 0, drift = 1.2, tile}) => (
  <>
    {Array.from({length: count}, (_, i) => {
      const x = (random(`${seed}x${i}`) - 0.5) * width * 1.4;
      const y = (random(`${seed}y${i}`) - 0.5) * height * 1.3;
      const z = -900 + random(`${seed}z${i}`) * 1300 + frame * drift;
      const size = 90 + random(`${seed}s${i}`) * 70;
      const blur = Math.min(14, Math.abs(z - focusZ) / 70);
      const rz = (random(`${seed}r${i}`) - 0.5) * 16;
      return (
        <Node3D key={i} pose={{x, y, z, rz}}>
          <div
            style={{
              position: 'absolute',
              left: -size / 2,
              top: -size / 2,
              width: size,
              height: size,
              borderRadius: size * 0.26,
              background: 'linear-gradient(150deg, #fffaf0, #f1e4cc)',
              boxShadow: '0 18px 30px rgba(120,90,40,0.16), inset 0 1px 0 #fff',
              filter: blur > 0.5 ? `blur(${blur}px)` : undefined,
              display: 'grid',
              placeItems: 'center',
            }}
          >
            {tile ? tile(i) : <div style={{width: size * 0.16, height: size * 0.16, borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, #ffe2a0, #d9a441 60%, #9c6a1c)', opacity: 0.55}} />}
          </div>
        </Node3D>
      );
    })}
  </>
);

/**
 * Линза-портал: под кругом виден `inside`, снаружи `outside`. r — радиус в px (анимируй сам),
 * cx, cy — центр в кадре. ring — толщина золотого обода.
 */
export const LensReveal: React.FC<{
  cx: number;
  cy: number;
  r: number;
  ring?: number;
  ringColor?: string;
  outside: React.ReactNode;
  inside: React.ReactNode;
}> = ({cx, cy, r, ring = 10, ringColor = '#8a5a1e', outside, inside}) => (
  <div style={{position: 'absolute', inset: 0}}>
    <div style={{position: 'absolute', inset: 0}}>{outside}</div>
    <div style={{position: 'absolute', inset: 0, clipPath: `circle(${Math.max(0, r)}px at ${cx}px ${cy}px)`}}>{inside}</div>
    {r > 1 && (
      <div
        style={{
          position: 'absolute',
          left: cx - r,
          top: cy - r,
          width: r * 2,
          height: r * 2,
          borderRadius: '50%',
          border: `${ring}px solid ${ringColor}`,
          boxShadow: `0 10px 30px rgba(80,50,10,0.25), inset 0 0 0 2px rgba(255,230,180,0.5)`,
          boxSizing: 'border-box',
        }}
      />
    )}
  </div>
);
