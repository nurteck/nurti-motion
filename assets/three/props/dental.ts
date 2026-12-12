// dental.ts — стоматология: модель зуба (моляр), зубная щётка, стоматологическое зеркало, тюбик пасты, элайнер-кейс.
// Масштаб 1 ед. ≈ 10.5 мм, но зуб — «макет» крупно (≈ 8 ед.), как демонстрационная модель в клинике.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {canvasTexture} from '../Scene3D';
import {brushedMetal, chrome, plastic, rubber} from '../materials';
import {FONT, shadows} from './common';

const box = (w: number, h: number, d: number, r: number, m: THREE.Material, seg = 4) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, seg, r), m);

/** Эмаль: тёплый белый, глянец с лёгкой полупрозрачностью. */
export const enamel = () => new THREE.MeshPhysicalMaterial({color: '#f7f3ea', roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.12, transmission: 0.08, thickness: 2, sheen: 0.3, sheenColor: new THREE.Color('#fff8e8'), envMapIntensity: 0.9});

/** Моляр: коронка с четырьмя буграми и два корня. healthy=false — на коронке тёмное пятно кариеса. */
export const makeTooth = (opt: {healthy?: boolean; scale?: number} = {}) => {
  const g = new THREE.Group();
  const m = enamel();
  // коронка: сфера → сплюснутый «кубик» с буграми сверху
  const crown = new THREE.SphereGeometry(3, 96, 64);
  const p = crown.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // squircle: сделать бока прямее
    const r = Math.hypot(v.x, v.z);
    const k = r > 0 ? Math.pow(Math.abs(v.x / r) ** 4 + Math.abs(v.z / r) ** 4, -0.25 * 0.55) : 1;
    v.x *= k * 1.05; v.z *= k * 0.95;
    if (v.y > 0) {
      v.y *= 0.72;
      // 4 бугра и фиссура крестом
      const cusp = [[1.3, 1.2], [-1.3, 1.2], [1.3, -1.2], [-1.3, -1.2]].reduce((s, [cx, cz]) => s + Math.exp(-((v.x - cx) ** 2 + (v.z - cz) ** 2) / 1.1), 0);
      const fiss = Math.exp(-(v.x * v.x) / 0.08) + Math.exp(-(v.z * v.z) / 0.08);
      v.y += (cusp * 0.55 - fiss * 0.35) * (v.y / 2.2);
    } else v.y *= 0.55;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  crown.computeVertexNormals();
  const cr = new THREE.Mesh(crown, m);
  cr.position.y = 7.2;
  // корни: изогнутые сужающиеся трубки
  [-1, 1].forEach((s) => {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(s * 1.4, 6.6, 0), new THREE.Vector3(s * 1.7, 4, 0.2), new THREE.Vector3(s * 1.5, 1.6, 0), new THREE.Vector3(s * 1.0, 0.3, -0.1)]);
    const tube = new THREE.TubeGeometry(curve, 48, 1, 32);
    const tp = tube.attributes.position as THREE.BufferAttribute;
    // сужение к кончику: масштаб вокруг осевой точки
    for (let i = 0; i < tp.count; i++) {
      const seg = Math.floor(i / 33) / 48;
      const c = curve.getPoint(seg);
      v.fromBufferAttribute(tp, i).sub(c).multiplyScalar(1.15 - seg * 0.85).add(c);
      tp.setXYZ(i, v.x, v.y, v.z);
    }
    tube.computeVertexNormals();
    g.add(new THREE.Mesh(tube, m));
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), m);
    tip.position.copy(curve.getPoint(1));
    g.add(tip);
  });
  g.add(cr);
  if (opt.healthy === false) {
    const spot = new THREE.Mesh(new THREE.CircleGeometry(0.6, 24), new THREE.MeshStandardMaterial({color: '#5a4430', roughness: 0.6}));
    spot.rotation.x = -Math.PI / 2;
    spot.position.set(0.9, 9.15, 0.8);
    g.add(spot);
  }
  g.scale.setScalar(opt.scale ?? 1);
  return shadows(g);
};

/** Зубная щётка: ручка (пластик + резиновая вставка), головка с пучками щетины. Лежит. */
export const makeToothbrush = (opt: {color?: string; bristle?: string} = {}) => {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 15, 8, 32), plastic(opt.color ?? '#7fb8c9', 'gloss'));
  handle.rotation.z = Math.PI / 2;
  handle.scale.set(1, 1, 0.7);
  const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.58, 4, 8, 24), rubber('#f2f0ec'));
  grip.rotation.z = Math.PI / 2;
  grip.position.x = -3.5;
  grip.scale.set(1, 1, 0.72);
  const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 3, 8, 24), plastic(opt.color ?? '#7fb8c9', 'gloss'));
  neck.rotation.z = Math.PI / 2;
  neck.position.x = 9;
  const head = box(3.2, 0.45, 1.25, 0.2, plastic(opt.color ?? '#7fb8c9', 'gloss'));
  head.position.set(11.6, 0.05, 0);
  const tuftG = new THREE.CylinderGeometry(0.17, 0.15, 1.2, 10);
  const tuftM = new THREE.MeshPhysicalMaterial({color: opt.bristle ?? '#ffffff', roughness: 0.45, sheen: 1, sheenColor: new THREE.Color('#ffffff')});
  const tuftM2 = new THREE.MeshPhysicalMaterial({color: '#8fd0e0', roughness: 0.45, sheen: 1});
  for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) {
    const t = new THREE.Mesh(tuftG, (i + j) % 3 === 0 ? tuftM2 : tuftM);
    t.position.set(10.35 + i * 0.36, 0.85, -0.38 + j * 0.38);
    g.add(t);
  }
  g.add(handle, grip, neck, head);
  g.rotation.z = Math.PI; // щетина смотрит вверх, когда группа повёрнута ниже
  g.rotation.set(0, 0, 0);
  g.position.y = 0.55;
  const root = new THREE.Group();
  root.add(g);
  return shadows(root);
};

/** Стоматологическое зеркало: стальная рукоять с насечкой, круглое зеркальце под углом. Лежит. */
export const makeDentalMirror = () => {
  const g = new THREE.Group();
  const steel = brushedMetal('#d6d4d0');
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 11, 6), steel);
  handle.rotation.z = Math.PI / 2;
  // насечка: кольца
  for (let i = 0; i < 18; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.04, 6, 24), steel); r.rotation.y = Math.PI / 2; r.position.x = -4 + i * 0.35; g.add(r); }
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 4, 16), steel);
  shank.rotation.z = Math.PI / 2;
  shank.position.x = 7.4;
  const head = new THREE.Group();
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.22, 48), steel);
  const mir = new THREE.Mesh(new THREE.CircleGeometry(0.85, 48), chrome('#f6f6f6'));
  mir.rotation.x = -Math.PI / 2;
  mir.position.y = 0.115;
  head.add(cup, mir);
  head.position.set(10.1, 0.35, 0);
  head.rotation.z = 0.45;
  g.add(handle, shank, head);
  g.position.y = 0.45;
  return shadows(g);
};

/** Тюбик зубной пасты: сплющенный к концу, крышка, надпись brand. */
export const makeToothpaste = (opt: {color?: string; brand?: string} = {}) => {
  const tx = canvasTexture(1024, 256);
  tx.draw('t', (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.fillStyle = opt.color ?? '#3a8fb7'; c.fillRect(0, 0, w, 70); c.fillRect(0, h - 40, w, 40);
    c.fillStyle = '#1b3a4a'; c.font = `800 110px ${FONT}`; c.textAlign = 'center'; c.fillText(opt.brand ?? 'DENTA', w / 2, 180);
  });
  const geo = new THREE.CylinderGeometry(1.7, 1.7, 15, 64, 32, true);
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), u = (y + 7.5) / 15; // 0 — у крышки, 1 — у шва
    const flat = Math.pow(u, 1.6);
    p.setX(i, p.getX(i) * (1 + flat * 0.45));
    p.setZ(i, p.getZ(i) * (1 - flat * 0.93));
  }
  geo.computeVertexNormals();
  const tube = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({map: tx.tex, roughness: 0.35, clearcoat: 0.6, side: THREE.DoubleSide}));
  const seam = box(5.1, 0.9, 0.35, 0.08, plastic('#ffffff', 'satin'));
  seam.position.y = 7.6;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.15, 1.8, 32), plastic('#ffffff', 'gloss'));
  cap.position.y = -8.4;
  const g = new THREE.Group();
  g.add(tube, seam, cap);
  g.rotation.z = Math.PI / 2;
  g.position.y = 1.75;
  const root = new THREE.Group();
  root.add(g);
  return shadows(root);
};

/** Кейс для элайнеров/капы: прозрачная крышка на белом основании. */
export const makeAlignerCase = (color = '#ffffff') => {
  const g = new THREE.Group();
  const base = box(8, 1.5, 7, 1.6, plastic(color, 'gloss'), 8);
  base.position.y = 0.75;
  const lid = box(8, 1.6, 7, 1.6, new THREE.MeshPhysicalMaterial({color: '#e8f3f7', transmission: 0.9, roughness: 0.08, thickness: 0.4, ior: 1.45}), 8);
  lid.position.y = 2.3;
  g.add(base, lid);
  return shadows(g);
};
