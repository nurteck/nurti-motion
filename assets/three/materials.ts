// materials.ts — физичные материалы для предметов из кода. Фактуры рисуются в canvas (без скачиваний).
// Правило реализма: у настоящих вещей нет идеально ровного цвета и идеальной гладкости —
// микро-шероховатость (roughnessMap), шлифовка (anisotropy), фаска на краях (RoundedBox) и тень делают «вещь».
import * as THREE from 'three';

const tex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = false, repeat?: [number, number]) => {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
};
let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** Шлифованный металл. radial — круговая шлифовка (чаши, крышки), иначе вдоль. */
export const brushedMetal = (color = '#d9d5cf', opt: {radial?: boolean; roughness?: number} = {}) => {
  seed = 7;
  const rough = tex(512, 512, (g) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1400; i++) {
      const v = 100 + rnd() * 70;
      g.strokeStyle = `rgba(${v},${v},${v},0.35)`;
      g.lineWidth = 0.6 + rnd();
      g.beginPath();
      if (opt.radial) { const r = rnd() * 256; g.arc(256, 256, r, 0, Math.PI * 2); } else { const y = rnd() * 512; g.moveTo(0, y); g.lineTo(512, y + (rnd() - 0.5) * 4); }
      g.stroke();
    }
  });
  return new THREE.MeshPhysicalMaterial({color, metalness: 1, roughness: opt.roughness ?? 0.32, roughnessMap: rough, anisotropy: 0.7, anisotropyRotation: opt.radial ? Math.PI / 2 : 0, envMapIntensity: 1.1});
};
export const chrome = (color = '#e8e8ea') => new THREE.MeshPhysicalMaterial({color, metalness: 1, roughness: 0.06, envMapIntensity: 1.3});
export const gold = (color = '#f0b45e', roughness = 0.2) => new THREE.MeshPhysicalMaterial({color, metalness: 1, roughness, clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: 1.3});
export const roseGold = () => gold('#e8a67a', 0.2);
export const whiteGold = () => gold('#e9e4da', 0.18);

/** Пластик: matte — soft-touch, gloss — глянцевый с лаком. */
export const plastic = (color: string, kind: 'matte' | 'gloss' | 'satin' = 'satin') =>
  new THREE.MeshPhysicalMaterial({
    color, metalness: 0, roughness: kind === 'matte' ? 0.62 : kind === 'gloss' ? 0.18 : 0.4,
    clearcoat: kind === 'gloss' ? 1 : kind === 'satin' ? 0.3 : 0.1, clearcoatRoughness: kind === 'gloss' ? 0.05 : 0.35, envMapIntensity: 0.7,
  });
export const rubber = (color = '#1d1c1b') => new THREE.MeshStandardMaterial({color, roughness: 0.92, metalness: 0});

/** Стекло (прозрачное, с преломлением). tint — лёгкий оттенок (флаконы). */
export const glass = (tint = '#ffffff', opt: {thickness?: number; roughness?: number} = {}) =>
  new THREE.MeshPhysicalMaterial({color: tint, metalness: 0, roughness: opt.roughness ?? 0.03, transmission: 1, thickness: opt.thickness ?? 0.6, ior: 1.5, envMapIntensity: 1.2, attenuationColor: new THREE.Color(tint), attenuationDistance: 3});
/** Жидкость/лак в стекле: окрашенный полупрозрачный. */
// Без transmission: прозрачное в прозрачном three.js не рисует (жидкость за стеклом пропадает). Глубину даёт clearcoat + sheen.
export const liquid = (color: string) => new THREE.MeshPhysicalMaterial({color, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, sheen: 0.4, sheenColor: new THREE.Color(color).offsetHSL(0, 0, 0.25), envMapIntensity: 0.9});
export const ceramic = (color = '#f4f2ee') => new THREE.MeshPhysicalMaterial({color, roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.08, envMapIntensity: 0.8});
export const paper = (color = '#fbfaf6') => new THREE.MeshStandardMaterial({color, roughness: 0.85, emissive: '#ffffff', emissiveIntensity: 0.12});
export const fabric = (color: string, sheen = '#ffffff') => new THREE.MeshPhysicalMaterial({color, roughness: 1, sheen: 1, sheenRoughness: 0.5, sheenColor: new THREE.Color(sheen), envMapIntensity: 0.4});
export const leather = (color = '#5a3a26') => {
  seed = 3;
  const bump = tex(256, 256, (g) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3000; i++) { const v = 90 + rnd() * 80; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(rnd() * 256, rnd() * 256, 1.5, 1.5); }
  }, false, [4, 4]);
  return new THREE.MeshPhysicalMaterial({color, roughness: 0.55, roughnessMap: bump, bumpMap: bump, bumpScale: 0.6, clearcoat: 0.25, clearcoatRoughness: 0.5, envMapIntensity: 0.6});
};
/** Дерево: светлый дуб / орех. Волокна вдоль X. */
export const wood = (kind: 'oak' | 'walnut' = 'oak') => {
  seed = 11;
  const [a, b] = kind === 'oak' ? ['#c9a77c', '#a8835a'] : ['#6b4a33', '#4a311f'];
  const map = tex(1024, 256, (g) => {
    g.fillStyle = a; g.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 160; i++) {
      g.strokeStyle = b; g.globalAlpha = 0.15 + rnd() * 0.35; g.lineWidth = 0.5 + rnd() * 2.5;
      const y = rnd() * 256; g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= 1024; x += 64) g.lineTo(x, y + Math.sin(x * 0.01 + i) * 6 + (rnd() - 0.5) * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
  }, true, [1, 1]);
  return new THREE.MeshPhysicalMaterial({map, roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 0.5});
};
/** Мрамор: светлый с прожилками (столешницы салонов, ювелирки, клиник). */
export const marble = (base = '#f2efea', vein = '#b9b2a8') => {
  seed = 5;
  const map = tex(1024, 1024, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
    for (let k = 0; k < 14; k++) {
      g.strokeStyle = vein; g.globalAlpha = 0.12 + rnd() * 0.3; g.lineWidth = 0.6 + rnd() * 2.2;
      let x = rnd() * 1024, y = 0; g.beginPath(); g.moveTo(x, y);
      while (y < 1024) { x += (rnd() - 0.45) * 60; y += 20 + rnd() * 40; g.lineTo(x, y); }
      g.stroke();
    }
    g.globalAlpha = 1;
  }, true);
  return new THREE.MeshPhysicalMaterial({map, roughness: 0.18, clearcoat: 0.6, clearcoatRoughness: 0.1, envMapIntensity: 0.6});
};
/** Светящийся экран (телефон, терминал, ноутбук): canvas-текстура без тонмаппинга — цвета UI как в макете. */
// Слой экрана держать ≥ 0.03 ед. над корпусом: при камере в 60–100 ед. меньший зазор даёт z-fighting (серый экран с рябью).
export const screen = (map: THREE.Texture) => new THREE.MeshBasicMaterial({map, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
