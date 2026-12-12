// beauty.ts — салоны красоты, маникюр, косметология, барбершопы.
// Ножницы, расчёска, фен, лак для ногтей, баночка крема, флакон с пипеткой, ручное зеркало,
// машинка для стрижки, опасная бритва, помазок, барбер-столб. Масштаб 1 ед. ≈ 10.5 мм, лежат на полу.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {canvasTexture} from '../Scene3D';
import {brushedMetal, ceramic, chrome, fabric, glass, gold, liquid, plastic, rubber, wood} from '../materials';
import {shadows} from './common';

const box = (w: number, h: number, d: number, r: number, m: THREE.Material, seg = 4) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, seg, r), m);
const extrude = (shape: THREE.Shape, depth: number, bevel = 0.05) => {
  const g = new THREE.ExtrudeGeometry(shape, {depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 32});
  g.translate(0, 0, -depth / 2);
  return g;
};

/** Парикмахерские ножницы (лежат на столе), open — угол раскрытия, градусы. */
export const makeScissors = (opt: {open?: number; handle?: string} = {}) => {
  const g = new THREE.Group();
  const steel = chrome('#dcdcde');
  const half = (sign: number) => {
    const h = new THREE.Group();
    const blade = new THREE.Shape();
    blade.moveTo(0, -0.35 * sign);
    blade.quadraticCurveTo(7, -0.5 * sign, 12, 0.05 * sign);
    blade.lineTo(12, 0.12 * sign);
    blade.quadraticCurveTo(6, 0.2 * sign, 0, 0.35 * sign);
    blade.lineTo(0, -0.35 * sign);
    const b = new THREE.Mesh(extrude(blade, 0.12, 0.03), steel);
    const shank = new THREE.Shape();
    shank.moveTo(0, -0.3); shank.lineTo(-3.2, -0.6 * sign - 0.9 * sign); shank.lineTo(-3.4, -0.6 * sign - 0.4 * sign); shank.lineTo(0, 0.3); shank.lineTo(0, -0.3);
    const s = new THREE.Mesh(extrude(shank, 0.14, 0.04), steel);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.22, 16, 48), opt.handle ? gold(opt.handle, 0.25) : steel);
    ring.position.set(-4.3, -1.5 * sign, 0);
    ring.scale.set(1.15, 0.85, 1);
    h.add(b, s, ring);
    if (sign < 0) { const tang = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 1.4, 4, 12), steel); tang.position.set(-5.2, 2.6, 0); tang.rotation.z = 0.9; h.add(tang); }
    h.position.z = sign * 0.08;
    return h;
  };
  const a = half(1), b = half(-1);
  const ang = ((opt.open ?? 14) * Math.PI) / 180;
  a.rotation.z = ang / 2;
  b.rotation.z = -ang / 2;
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.5, 24), brushedMetal('#bdb9b2'));
  screw.rotation.x = Math.PI / 2;
  g.add(a, b, screw);
  g.rotation.x = -Math.PI / 2;
  g.position.y = 0.3;
  const root = new THREE.Group();
  root.add(g);
  return {group: shadows(root), setOpen: (deg: number) => { const r = (deg * Math.PI) / 180; a.rotation.z = r / 2; b.rotation.z = -r / 2; }};
};

/** Расчёска: спинка и зубья (частые и редкие). */
export const makeComb = (color = '#1e1c1a') => {
  const g = new THREE.Group();
  const m = plastic(color, 'satin');
  const spine = box(18, 0.45, 1.4, 0.2, m);
  spine.position.set(0, 0.23, -1.4);
  for (let i = 0; i < 46; i++) {
    const fine = i > 18;
    const tooth = box(fine ? 0.16 : 0.24, 0.4, 2.4, 0.07, m, 2);
    tooth.position.set(-8.6 + i * 0.37, 0.2, 0.4);
    g.add(tooth);
  }
  g.add(spine);
  return shadows(g);
};

/** Фен: корпус, сопло, ручка с кнопками, решётка сзади. Стоит на ручке → лежит на боку (lying). */
export const makeHairDryer = (opt: {color?: string} = {}) => {
  const g = new THREE.Group();
  const m = plastic(opt.color ?? '#f1ece4', 'gloss');
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(3.0, 7, 12, 48), m);
  body.rotation.z = Math.PI / 2;
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.9, 3, 48), plastic('#2a2826', 'satin'));
  nozzle.rotation.z = Math.PI / 2;
  nozzle.position.x = 6.6;
  const grill = new THREE.Mesh(new THREE.CircleGeometry(2.5, 48), new THREE.MeshStandardMaterial({color: '#151413', roughness: 0.8}));
  grill.rotation.y = -Math.PI / 2;
  grill.position.x = -6.45;
  const handle = new THREE.Mesh(new THREE.CapsuleGeometry(1.4, 7, 8, 32), m);
  handle.position.set(-1.2, -5.6, 0);
  handle.rotation.z = 0.18;
  const btn = box(0.8, 1.6, 0.5, 0.2, plastic('#d8ac49', 'satin'));
  btn.position.set(-0.1, -4.4, 1.3);
  g.add(body, nozzle, grill, handle, btn);
  g.rotation.x = -Math.PI / 2;
  g.position.y = 3.0;
  const root = new THREE.Group();
  root.add(g);
  return shadows(root);
};

/** Лак для ногтей: стеклянный флакон с цветным лаком, чёрная глянцевая крышка. */
export const makeNailPolish = (color = '#b3263a') => {
  const g = new THREE.Group();
  const bottle = new THREE.Mesh(new RoundedBoxGeometry(3.4, 3.4, 3.4, 6, 0.9), glass('#ffffff', {thickness: 0.4}));
  bottle.position.y = 1.7;
  const lacquer = new THREE.Mesh(new RoundedBoxGeometry(2.9, 2.7, 2.9, 6, 0.75), liquid(color));
  lacquer.position.y = 1.55;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.5, 32), glass());
  neck.position.y = 3.6;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 4.2, 48), plastic('#0f0f10', 'gloss'));
  cap.position.y = 6.0;
  g.add(bottle, lacquer, neck, cap);
  return shadows(g);
};

/** Баночка крема: керамика/матовое стекло, золотая крышка, этикетка. */
export const makeCreamJar = (opt: {jar?: string; lid?: string; label?: string} = {}) => {
  const g = new THREE.Group();
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 3.6, 72), ceramic(opt.jar ?? '#f3ede4'));
  jar.position.y = 1.8;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 1.4, 72), gold(opt.lid ?? '#e3c07a', 0.22));
  lid.position.y = 4.3;
  const tx = canvasTexture(1024, 160);
  tx.draw('l', (c, w, h) => { c.fillStyle = 'rgba(0,0,0,0)'; c.clearRect(0, 0, w, h); c.fillStyle = '#4a3f33'; c.font = `600 70px Onest, Arial`; c.textAlign = 'center'; c.fillText(opt.label ?? 'CREAM', w / 4, 105); });
  const label = new THREE.Mesh(new THREE.CylinderGeometry(3.42, 3.42, 1.2, 72, 1, true), new THREE.MeshStandardMaterial({map: tx.tex, transparent: true, roughness: 0.6}));
  label.position.y = 1.9;
  g.add(jar, lid, label);
  return shadows(g);
};

/** Флакон сыворотки с пипеткой (янтарное стекло). */
export const makeDropperBottle = (tint = '#b0702a') => {
  const g = new THREE.Group();
  const prof = [[0, 0], [2.2, 0], [2.4, 0.3], [2.4, 6.2], [1.9, 7.0], [1.0, 7.4], [1.0, 7.8], [0, 7.8]].map(([x, y]) => new THREE.Vector2(x, y));
  const b = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), glass(tint, {thickness: 1.2}));
  const fill = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 4.5, 48), liquid('#d39a4a'));
  fill.position.y = 2.5;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 1.4, 48), gold('#e3c07a', 0.2));
  collar.position.y = 8.4;
  const bulb = new THREE.Mesh(new THREE.CapsuleGeometry(0.95, 1.6, 8, 32), rubber('#1a1918'));
  bulb.position.y = 10.4;
  g.add(b, fill, collar, bulb);
  return shadows(g);
};

/** Ручное зеркало: круглое стекло-зеркало в золотой оправе с ручкой. Лежит. */
export const makeHandMirror = () => {
  const g = new THREE.Group();
  const mirror = new THREE.Mesh(new THREE.CircleGeometry(5, 64), chrome('#f4f4f4'));
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.y = 0.62;
  const frame = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.4, 24, 96), gold('#e3c07a', 0.25));
  frame.rotation.x = Math.PI / 2;
  frame.position.y = 0.4;
  const back = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 0.5, 64), gold('#e3c07a', 0.3));
  back.position.y = 0.3;
  const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.6, 8, 8, 24), gold('#e3c07a', 0.25));
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0, 0.6, 9.5);
  g.add(back, mirror, frame, handle);
  return shadows(g);
};

/** Машинка для стрижки (барбершоп): корпус, ножевой блок, кнопка, шнур уходит назад. Лежит. */
export const makeHairClipper = (opt: {color?: string} = {}) => {
  const g = new THREE.Group();
  const m = plastic(opt.color ?? '#1b1a19', 'satin');
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(2.0, 11, 12, 48), m);
  body.scale.set(1, 1, 0.72);
  body.rotation.z = Math.PI / 2;
  const grip = box(9, 0.3, 2.6, 0.12, brushedMetal('#c9a35a', {roughness: 0.3}));
  grip.position.set(-1.5, 1.42, 0);
  grip.scale.z = 0.95;
  const head = box(1.8, 3.8, 3.6, 0.3, brushedMetal('#d9d5cf'));
  head.position.set(7.6, 0, 0);
  const teeth = new THREE.Group();
  for (let i = 0; i < 22; i++) { const tt = box(0.9, 0.12, 0.1, 0.03, chrome(), 1); tt.position.set(8.8, 0, -1.6 + i * 0.152); teeth.add(tt); }
  const sw = box(1.4, 0.4, 0.9, 0.2, plastic('#d8ac49', 'satin'));
  sw.position.set(2.0, 1.45, 0);
  const cord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-7.4, 0, 0), new THREE.Vector3(-11, -0.5, 1.5), new THREE.Vector3(-15, -1.6, -1), new THREE.Vector3(-22, -1.9, 2)]), 64, 0.32, 12), rubber('#141413'));
  g.add(body, grip, head, teeth, sw, cord);
  g.position.y = 1.9;
  return shadows(g);
};

/** Опасная бритва: лезвие (зеркальная сталь) раскрыто из рукояти (орех). open — градусы, 0 — сложена. */
export const makeStraightRazor = (opt: {open?: number} = {}) => {
  const g = new THREE.Group();
  const bladeS = new THREE.Shape();
  bladeS.moveTo(0, 0); bladeS.lineTo(7.2, 0); bladeS.quadraticCurveTo(8.2, 0.1, 8.2, 1.2); bladeS.lineTo(8.0, 2.2); bladeS.lineTo(0.6, 1.9); bladeS.lineTo(0, 1.2); bladeS.lineTo(0, 0);
  const blade = new THREE.Mesh(extrude(bladeS, 0.12, 0.02), chrome('#e8e8ea'));
  const tang = new THREE.Mesh(extrude((() => { const s = new THREE.Shape(); s.moveTo(0, 0.5); s.lineTo(-2.6, 0.8); s.lineTo(-2.8, 1.4); s.lineTo(0, 1.5); return s; })(), 0.14, 0.03), brushedMetal('#cfcac2'));
  const bl = new THREE.Group();
  bl.add(blade, tang);
  const scaleS = new THREE.Shape();
  scaleS.moveTo(0, 0); scaleS.quadraticCurveTo(5, -0.5, 10, 0.2); scaleS.quadraticCurveTo(10.6, 1.0, 10, 1.8); scaleS.quadraticCurveTo(5, 2.2, 0, 1.8); scaleS.quadraticCurveTo(-0.6, 0.9, 0, 0);
  const handle = new THREE.Mesh(extrude(scaleS, 0.5, 0.15), wood('walnut'));
  handle.position.set(-10.2, -0.1, 0);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.9, 16), brushedMetal('#d9b46a'));
  pin.rotation.x = Math.PI / 2;
  pin.position.set(-0.1, 1.0, 0);
  bl.position.set(0, 0, 0);
  bl.rotation.z = -Math.PI + ((opt.open ?? 160) * Math.PI) / 180;
  g.add(handle, bl, pin);
  g.rotation.x = -Math.PI / 2;
  g.position.y = 0.35;
  const root = new THREE.Group();
  root.add(g);
  return shadows(root);
};

/** Помазок для бритья: ручка (хром + смола), ворс (барсук). */
export const makeShavingBrush = () => {
  const g = new THREE.Group();
  const prof = [[0, 0], [2.0, 0], [2.2, 0.4], [1.6, 3.0], [1.5, 5.4], [1.9, 6.0], [0, 6.0]].map(([x, y]) => new THREE.Vector2(x, y));
  const handle = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), plastic('#2b211b', 'gloss'));
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, 0.4, 48), chrome());
  ring.position.y = 6.1;
  const knotP = [[0, 0], [1.8, 0], [2.6, 2.4], [2.6, 3.8], [2.0, 5.0], [0.8, 5.5], [0, 5.6]].map(([x, y]) => new THREE.Vector2(x, y));
  const knot = new THREE.Mesh(new THREE.LatheGeometry(knotP, 64), fabric('#d9cdb8', '#fff4e0'));
  knot.position.y = 6.3;
  const tip = new THREE.Mesh(new THREE.SphereGeometry(2.0, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2.4), fabric('#f3ede2'));
  tip.position.y = 9.0;
  g.add(handle, ring, knot, tip);
  return shadows(g);
};

/** Барбер-столб: стеклянный цилиндр, внутри вращающиеся полосы (setSpin(t)), хромированные шапки. */
export const makeBarberPole = (colors: [string, string, string] = ['#c23b3b', '#f6f3ee', '#2f4f8a']) => {
  const g = new THREE.Group();
  const tx = canvasTexture(512, 1024);
  tx.draw('p', (c, w, h) => {
    c.fillStyle = colors[1]; c.fillRect(0, 0, w, h);
    c.save(); c.transform(1, -0.6, 0, 1, 0, 0);
    for (let i = -6; i < 20; i++) { c.fillStyle = i % 2 === 0 ? colors[0] : colors[2]; c.fillRect(0, i * 128, w, 52); }
    c.restore();
  });
  tx.tex.wrapS = tx.tex.wrapT = THREE.RepeatWrapping;
  tx.tex.repeat.set(1, 1.5);
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 22, 64, 1, true), new THREE.MeshStandardMaterial({map: tx.tex, roughness: 0.5, emissive: '#ffffff', emissiveMap: tx.tex, emissiveIntensity: 0.25}));
  inner.position.y = 15;
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 22, 64, 1, true), glass('#ffffff', {thickness: 0.2}));
  shell.position.y = 15;
  const capP = [[0, 0], [3.2, 0], [3.2, 1.2], [2.8, 2.0], [0, 2.0]].map(([x, y]) => new THREE.Vector2(x, y));
  const capB = new THREE.Mesh(new THREE.LatheGeometry(capP, 64), chrome());
  capB.position.y = 2;
  const capT = new THREE.Mesh(new THREE.LatheGeometry(capP, 64), chrome());
  capT.rotation.x = Math.PI;
  capT.position.y = 28;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1.6, 48, 24), chrome());
  ball.position.y = 29.4;
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.4, 2, 48), chrome());
  stand.position.y = 1;
  g.add(inner, shell, capB, capT, ball, stand);
  return {group: shadows(g), setSpin: (t: number) => { tx.tex.offset.y = -t * 0.25; }};
};
