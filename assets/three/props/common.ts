// common.ts — универсальные предметы для любой ниши: телефон, ноутбук, платёжный терминал, банковская карта,
// чек, монеты, документы, папка, калькулятор, ручка, чашка кофе, растение в горшке, подарочная коробка.
// Масштаб: 1 ед. ≈ 10.5 мм (как у колец/весов). Все группы стоят на полу (y = 0), «лицом» к +Z.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {canvasTexture} from '../Scene3D';
import {brushedMetal, ceramic, fabric, gold, liquid, paper, plastic, rubber, screen} from '../materials';

export const FONT = 'Onest, Arial, sans-serif';
export const shadows = (g: THREE.Object3D) => { g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };
const box = (w: number, h: number, d: number, r: number, m: THREE.Material, seg = 4) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, seg, r), m);
type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

/** Смартфон: корпус, стекло экрана, камеры. Экран — canvas 1080×2340: setScreen(key, draw). lying — лежит на столе экраном вверх. */
export const makePhone = (opt: {color?: string; lying?: boolean} = {}) => {
  const g = new THREE.Group();
  const W = 7.0, H = 14.4, D = 0.78;
  const frame = box(W, H, D, 0.9, brushedMetal(opt.color ?? '#3b3936', {roughness: 0.28}), 8);
  const back = box(W - 0.1, H - 0.1, D - 0.06, 0.88, plastic(opt.color ?? '#2a2826', 'satin'), 8);
  back.position.z = -0.02;
  const scr = canvasTexture(1080, 2340);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.42, H - 0.42), screen(scr.tex));
  face.position.z = D / 2 + 0.03;
  const glassTop = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.2, H - 0.2), new THREE.MeshPhysicalMaterial({color: '#000', transparent: true, opacity: 0.04, roughness: 0.05, envMapIntensity: 0.25, depthWrite: false}));
  glassTop.position.z = D / 2 + 0.07;
  const island = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.2, 6, 16), new THREE.MeshBasicMaterial({color: '#050505'}));
  island.rotation.z = Math.PI / 2;
  island.position.set(0, H / 2 - 0.75, D / 2 + 0.05);
  const cam = new THREE.Group();
  const bump = box(2.6, 2.6, 0.2, 0.5, plastic(opt.color ?? '#2a2826', 'gloss'));
  cam.add(bump);
  [[-0.6, 0.6], [0.6, 0.6], [-0.6, -0.6]].forEach(([x, y]) => {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 32), new THREE.MeshPhysicalMaterial({color: '#0b0b0c', roughness: 0.05, clearcoat: 1}));
    lens.rotation.x = Math.PI / 2;
    lens.position.set(x, y, 0.12);
    cam.add(lens);
  });
  cam.position.set(-W / 2 + 1.7, H / 2 - 1.7, -D / 2 - 0.08);
  g.add(frame, back, face, glassTop, island, cam);
  // экран по умолчанию — заставка
  scr.draw('init', (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1d1a17'); gr.addColorStop(1, '#3a2f24'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const root = new THREE.Group();
  root.add(g);
  if (opt.lying) { g.rotation.x = -Math.PI / 2; g.position.y = D / 2; } else { g.position.y = H / 2; }
  shadows(root);
  face.castShadow = false;
  return {group: root, body: g, setScreen: (key: string, draw: Draw) => scr.draw(key, draw), size: {W, H, D}};
};

/** Ноутбук: алюминий, экран под углом open (градусы, 0 — закрыт). Экран 1920×1200: setScreen. */
export const makeLaptop = (opt: {open?: number; color?: string} = {}) => {
  const g = new THREE.Group();
  const W = 30, D = 21, T = 0.7;
  const alu = brushedMetal(opt.color ?? '#c9cbcd', {roughness: 0.35});
  const base = box(W, T, D, 0.5, alu, 6);
  base.position.y = T / 2;
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(W - 6, 9), plastic('#1c1c1e', 'matte'));
  deck.rotation.x = -Math.PI / 2;
  deck.position.set(0, T + 0.002, -2.6);
  // клавиши
  const keyM = plastic('#232325', 'matte');
  for (let r = 0; r < 5; r++) for (let k = 0; k < 13; k++) {
    const key = box(1.55, 0.08, 1.45, 0.12, keyM, 2);
    key.position.set(-W / 2 + 4.2 + k * 1.8, T + 0.05, -6.4 + r * 1.75);
    g.add(key);
  }
  const pad = box(10, 0.02, 6.4, 0.4, plastic('#b9bbbe', 'satin'));
  pad.position.set(0, T + 0.01, 5.6);
  const lid = new THREE.Group();
  const lidShell = box(W, 0.5, D, 0.5, alu, 6);
  lidShell.position.set(0, 0, -D / 2);
  const scr = canvasTexture(1920, 1200);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W - 1.6, D - 2.2), screen(scr.tex));
  face.rotation.x = -Math.PI / 2; // экран на +Y крышки: закрыта (rotation π) — смотрит на клавиатуру, открыта — на зрителя
  face.position.set(0, 0.32, -D / 2 + 0.2);
  const bezel = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.4, D - 0.4), new THREE.MeshStandardMaterial({color: '#0a0a0a', roughness: 0.3}));
  bezel.rotation.x = -Math.PI / 2;
  bezel.position.set(0, 0.256, -D / 2);
  lid.add(lidShell, bezel, face);
  lid.position.set(0, T, -D / 2 + 0.3);
  lid.rotation.x = Math.PI - deg(opt.open ?? 105);
  g.add(base, deck, pad, lid);
  scr.draw('init', (c, w, h) => { c.fillStyle = '#f5f1ea'; c.fillRect(0, 0, w, h); });
  shadows(g);
  face.castShadow = false;
  return {group: g, setScreen: (key: string, draw: Draw) => scr.draw(key, draw), setOpen: (a: number) => { lid.rotation.x = Math.PI - deg(a); }};
};
const deg = (d: number) => (d * Math.PI) / 180;

/** Платёжный терминал (POS) на подставке: экран 480×640 (setScreen), клавиши, слот карты. */
export const makePosTerminal = (opt: {color?: string} = {}) => {
  const g = new THREE.Group();
  const body = box(7.4, 1.6, 16, 1.2, plastic(opt.color ?? '#232220', 'satin'), 6);
  body.position.y = 0.8;
  body.rotation.x = -0.12;
  const scr = canvasTexture(480, 640);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 7.6), screen(scr.tex));
  face.rotation.x = -Math.PI / 2 - 0.12;
  face.position.set(0, 1.62 + 0.55, -3.2);
  const keyM = plastic('#3a3835', 'satin');
  const labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '✕', '0', '✓'];
  labels.forEach((l, i) => {
    const k = box(1.6, 0.3, 1.0, 0.25, i === 9 ? plastic('#c4443a', 'satin') : i === 11 ? plastic('#3a9a5a', 'satin') : keyM, 2);
    const r = Math.floor(i / 3), cI = i % 3;
    k.position.set(-2.1 + cI * 2.1, 1.75 - r * 0.15 + 0.5 * 0, 2.0 + r * 1.3);
    k.position.y = 1.6 + 0.1 - (2.0 + r * 1.3) * 0.12 + 0.12;
    g.add(k);
  });
  const slot = box(5.4, 0.5, 0.3, 0.12, rubber('#0b0b0b'));
  slot.position.set(0, 1.4, 8.0);
  g.add(body, face, slot);
  scr.draw('init', (c, w, h) => { c.fillStyle = '#f7f4ee'; c.fillRect(0, 0, w, h); c.fillStyle = '#16120d'; c.font = `700 64px ${FONT}`; c.textAlign = 'center'; c.fillText('18 878 с', w / 2, h / 2); c.font = `500 30px ${FONT}`; c.fillStyle = '#6b5f4f'; c.fillText('Приложите карту', w / 2, h / 2 + 60); });
  shadows(g);
  face.castShadow = false;
  return {group: g, setScreen: (key: string, draw: Draw) => scr.draw(key, draw)};
};

/** Банковская карта 85.6×54 мм с чипом. design — рисунок лицевой стороны (1024×646). */
export const makeBankCard = (opt: {color1?: string; color2?: string; label?: string} = {}) => {
  const tx = canvasTexture(1024, 646);
  tx.draw('c', (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, opt.color1 ?? '#1f1c19'); gr.addColorStop(1, opt.color2 ?? '#4a3b2a');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.85)'; c.font = `600 44px ${FONT}`; c.fillText('•••• 4417', 70, h - 90);
    c.font = `700 52px ${FONT}`; c.fillText(opt.label ?? '', 70, 110);
  });
  const face = new THREE.MeshPhysicalMaterial({map: tx.tex, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.15});
  const edge = plastic('#2a2622', 'satin');
  const card = new THREE.Mesh(new RoundedBoxGeometry(8.15, 0.08, 5.14, 2, 0.03), [edge, edge, face, edge, edge, edge]);
  card.position.y = 0.04;
  const chip = box(1.1, 0.02, 0.85, 0.1, gold('#d9b46a', 0.3), 2);
  chip.position.set(-2.6, 0.085, -0.3);
  const g = new THREE.Group();
  g.add(card, chip);
  return shadows(g);
};

/** Чек из термопринтера: длинная лента с текстом строк lines (верх → низ), волнистая. */
export const makeReceipt = (lines: string[] = ['ЧЕК', 'Стрижка · 900', 'Укладка · 600', 'ИТОГО · 1 500'], opt: {curl?: number} = {}) => {
  const L = 4 + lines.length * 1.4;
  const tx = canvasTexture(400, Math.round(400 * (L / 5.8)));
  tx.draw('r', (c, w, h) => {
    c.fillStyle = '#fbfaf6'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#26221d'; c.font = `500 26px ${FONT}`;
    lines.forEach((s, i) => { c.textAlign = i === 0 ? 'center' : 'left'; c.fillText(s, i === 0 ? w / 2 : 28, 70 + i * (h - 120) / Math.max(1, lines.length)); });
  });
  const geo = new THREE.PlaneGeometry(5.8, L, 1, 40);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); pos.setZ(i, Math.sin((y / L) * Math.PI * 2) * (opt.curl ?? 0.25)); }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({map: tx.tex, roughness: 0.85, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: tx.tex, emissiveIntensity: 0.2}));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.3;
  const g = new THREE.Group();
  g.add(m);
  return shadows(g);
};

/** Стопка монет (n штук), слегка неровная. */
export const makeCoinStack = (n = 8, opt: {color?: string} = {}) => {
  const g = new THREE.Group();
  const m = gold(opt.color ?? '#e9c27a', 0.28);
  const geo = new THREE.CylinderGeometry(1.2, 1.2, 0.2, 64);
  for (let i = 0; i < n; i++) {
    const c = new THREE.Mesh(geo, m);
    c.position.set(Math.sin(i * 2.3) * 0.06, 0.1 + i * 0.205, Math.cos(i * 1.7) * 0.06);
    g.add(c);
  }
  return shadows(g);
};

/** Лист A4 с заголовком и строками (документ, договор, отчёт). Лежит на столе. */
export const makeDocument = (title = 'Отчёт', opt: {lines?: number; table?: boolean} = {}) => {
  const tx = canvasTexture(840, 1188);
  tx.draw('d', (c, w, h) => {
    c.fillStyle = '#fdfcf9'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1d1a16'; c.font = `700 46px ${FONT}`; c.fillText(title, 70, 120);
    c.fillStyle = 'rgba(29,26,22,0.18)';
    const n = opt.lines ?? 14;
    for (let i = 0; i < n; i++) {
      const y = 200 + i * 62;
      if (opt.table) { c.fillRect(70, y, 360, 14); c.fillRect(560, y, 210, 14); c.fillRect(70, y + 34, 700, 2); } else c.fillRect(70, y, 700 - ((i * 37) % 180), 14);
    }
  });
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(21, 0.02, 29.7), [paper(), paper(), new THREE.MeshStandardMaterial({map: tx.tex, roughness: 0.85}), paper(), paper(), paper()]);
  sheet.position.y = 0.01;
  const g = new THREE.Group();
  g.add(sheet);
  return shadows(g);
};

/** Папка-скоросшиватель с документами внутри. */
export const makeFolder = (color = '#2f4a6b') => {
  const g = new THREE.Group();
  const m = plastic(color, 'satin');
  const back = box(23, 0.12, 31, 0.3, m, 2);
  back.position.y = 0.06;
  const docs = makeDocument('Договор', {lines: 12});
  docs.position.y = 0.13;
  docs.rotation.y = 0.03;
  const front = box(23, 0.12, 31, 0.3, m, 2);
  front.position.set(0, 0.32, 0);
  front.rotation.z = 0.05;
  g.add(back, docs, front);
  return {group: shadows(g), front};
};

/** Калькулятор бухгалтера: экран (setDisplay), клавиши. */
export const makeCalculator = () => {
  const g = new THREE.Group();
  const body = box(9, 1.0, 14.5, 0.6, plastic('#e9e6e0', 'satin'), 6);
  body.position.y = 0.5;
  const lcd = canvasTexture(640, 160);
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 1.9), new THREE.MeshBasicMaterial({map: lcd.tex, toneMapped: false}));
  disp.rotation.x = -Math.PI / 2;
  disp.position.set(0, 1.003, -5.0);
  const keyM = plastic('#cfcac2', 'satin'), opM = plastic('#3a3835', 'satin'), eqM = plastic('#d8ac49', 'satin');
  for (let r = 0; r < 5; r++) for (let k = 0; k < 4; k++) {
    const key = box(1.6, 0.35, 1.35, 0.3, k === 3 ? (r === 4 ? eqM : opM) : keyM, 3);
    key.position.set(-2.85 + k * 1.9, 1.05, -2.2 + r * 1.75);
    g.add(key);
  }
  g.add(body, disp);
  const setDisplay = (s: string) => lcd.draw(s, (c, w, h) => { c.fillStyle = '#c9cebb'; c.fillRect(0, 0, w, h); c.fillStyle = '#1c211c'; c.font = `600 110px ${FONT}`; c.textAlign = 'right'; c.fillText(s, w - 30, 125); });
  setDisplay('0');
  shadows(g);
  return {group: g, setDisplay};
};

/** Ручка: корпус, металлический клип и наконечник. Лежит вдоль X. */
export const makePen = (color = '#1c2b44') => {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 11, 8, 32), plastic(color, 'gloss'));
  body.rotation.z = Math.PI / 2;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.6, 32), brushedMetal('#d9d5cf'));
  tip.rotation.z = Math.PI / 2;
  tip.position.x = 6.6;
  const clip = box(4, 0.18, 0.3, 0.08, brushedMetal('#d9d5cf'));
  clip.position.set(-3.6, 0.5, 0);
  g.add(body, tip, clip);
  g.position.y = 0.45;
  const root = new THREE.Group();
  root.add(g);
  return shadows(root);
};

/** Чашка кофе на блюдце (керамика + кофе с пенкой). */
export const makeCoffeeCup = (color = '#f4f2ee') => {
  const g = new THREE.Group();
  const prof = [[0, 0], [2.4, 0], [2.6, 0.2], [3.4, 3.8], [3.55, 4.6], [3.35, 4.6], [3.2, 3.9], [2.45, 0.45], [0, 0.45]].map(([x, y]) => new THREE.Vector2(x, y));
  const cup = new THREE.Mesh(new THREE.LatheGeometry(prof, 96), ceramic(color));
  cup.position.y = 0.4;
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(3.25, 64), new THREE.MeshPhysicalMaterial({color: '#6b4326', roughness: 0.35, clearcoat: 0.6}));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.4 + 4.0;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.28, 16, 48, Math.PI * 1.2), ceramic(color));
  handle.position.set(3.6, 2.6, 0);
  handle.rotation.z = -Math.PI * 0.6;
  const saucerP = [[0, 0], [5.4, 0.05], [5.8, 0.45], [5.6, 0.5], [3.2, 0.22], [0, 0.22]].map(([x, y]) => new THREE.Vector2(x, y));
  const saucer = new THREE.Mesh(new THREE.LatheGeometry(saucerP, 96), ceramic(color));
  g.add(cup, coffee, handle, saucer);
  return shadows(g);
};

/** Растение в керамическом горшке (листья — изогнутые плоскости). */
export const makePlant = (opt: {pot?: string; leaf?: string; leaves?: number} = {}) => {
  const g = new THREE.Group();
  const prof = [[0, 0], [3.0, 0], [3.6, 6.5], [3.8, 6.8], [3.5, 6.8], [3.3, 6.4], [0, 6.4]].map(([x, y]) => new THREE.Vector2(x, y));
  const pot = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), ceramic(opt.pot ?? '#e8e2d8'));
  const soil = new THREE.Mesh(new THREE.CircleGeometry(3.4, 32), new THREE.MeshStandardMaterial({color: '#3b2a1e', roughness: 1}));
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 6.2;
  g.add(pot, soil);
  const leafM = new THREE.MeshPhysicalMaterial({color: opt.leaf ?? '#3f6b3a', roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color('#9fc28a'), side: THREE.DoubleSide, clearcoat: 0.3});
  const n = opt.leaves ?? 9;
  for (let i = 0; i < n; i++) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.bezierCurveTo(1.6, 2.5, 1.4, 6.5, 0, 9);
    shape.bezierCurveTo(-1.4, 6.5, -1.6, 2.5, 0, 0);
    const geo = new THREE.ShapeGeometry(shape, 24);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < pos.count; k++) { const y = pos.getY(k), x = pos.getX(k); pos.setZ(k, -0.04 * y * y + Math.abs(x) * 0.35); }
    geo.computeVertexNormals();
    const leaf = new THREE.Mesh(geo, leafM);
    const a = (i / n) * Math.PI * 2;
    leaf.position.set(Math.cos(a) * 0.5, 6.3, Math.sin(a) * 0.5);
    leaf.rotation.set(0, -a + Math.PI / 2, 0);
    leaf.rotateX(-0.35 - (i % 3) * 0.2);
    leaf.scale.setScalar(0.8 + (i % 4) * 0.12);
    g.add(leaf);
  }
  return shadows(g);
};

/** Подарочная коробка с лентой и бантом (акции, сертификаты). */
export const makeGiftBox = (opt: {color?: string; ribbon?: string} = {}) => {
  const g = new THREE.Group();
  const m = plastic(opt.color ?? '#f1ebe1', 'matte');
  const rb = fabric(opt.ribbon ?? '#c9a24a', '#ffe9b0');
  const base = box(8, 6, 8, 0.15, m);
  base.position.y = 3;
  const lid = box(8.4, 1.4, 8.4, 0.15, m);
  lid.position.y = 6.5;
  const r1 = box(1.0, 7.3, 8.5, 0.05, rb), r2 = box(8.5, 7.3, 1.0, 0.05, rb);
  r1.position.y = r2.position.y = 3.62;
  const bow = new THREE.Group();
  [-1, 1].forEach((s) => { const loop = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.35, 12, 32), rb); loop.scale.set(1, 0.55, 1); loop.position.set(s * 1.2, 0, 0); loop.rotation.set(Math.PI / 2, 0, s * 0.4); bow.add(loop); });
  bow.position.y = 7.4;
  g.add(base, lid, r1, r2, bow);
  return shadows(g);
};

/** Бумажный стаканчик/бутылка воды — пропущено намеренно; кофе есть в makeCoffeeCup. */
export const makeLiquidGlass = (color = '#c9e3f2') => {
  const g = new THREE.Group();
  const prof = [[0, 0], [2.2, 0], [2.6, 7], [2.45, 7], [2.05, 0.3], [0, 0.3]].map(([x, y]) => new THREE.Vector2(x, y));
  const gl = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), new THREE.MeshPhysicalMaterial({color: '#ffffff', roughness: 0.02, transmission: 1, thickness: 0.3, ior: 1.5}));
  const water = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.05, 4.6, 48), liquid(color));
  water.position.y = 2.6;
  g.add(gl, water);
  return shadows(g);
};
void rubber;
