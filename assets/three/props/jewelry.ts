// props.ts — настоящие 3D-предметы ювелирного магазина для Scene3D.
// Масштаб: 1 ед. ≈ 10.5 мм (кольцо RING: внешний диаметр ≈ 1.9 ед. ≈ 20 мм).

import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {ringGeometry} from '../../gold/GoldStudio';
import {canvasTexture} from '../Scene3D';

const FONT = 'Onest, Arial, sans-serif';

/** Семисегментные цифры, как на LCD весов. x — правый край, y — верх, hgt — высота цифры. */
const SEGS: Record<string, string> = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g', ' ': ''};
const drawSeg = (c: CanvasRenderingContext2D, ch: string, x: number, y: number, hgt: number) => {
  const w = hgt * 0.52, t = hgt * 0.12, sk = hgt * 0.1, hh = hgt / 2;
  const P: Record<string, [number, number, number, number]> = {
    a: [t * 0.6, 0, w - t * 1.2, t], g: [t * 0.6, hh - t / 2, w - t * 1.2, t], d: [t * 0.6, hgt - t, w - t * 1.2, t],
    f: [0, t * 0.6, t, hh - t * 1.1], b: [w - t, t * 0.6, t, hh - t * 1.1], e: [0, hh + t * 0.5, t, hh - t * 1.1], c: [w - t, hh + t * 0.5, t, hh - t * 1.1],
  };
  c.save();
  c.translate(x, y);
  c.transform(1, 0, -sk / hgt, 1, sk, 0); // наклон как у LCD
  for (const k of 'abcdefg') {
    const on = (SEGS[ch] ?? '').includes(k);
    c.globalAlpha = on ? 1 : 0.06;
    const [sx, sy, sw, sh] = P[k];
    c.beginPath();
    c.roundRect(sx, sy, sw, sh, t * 0.35);
    c.fill();
  }
  c.restore();
};
const drawSegNumber = (c: CanvasRenderingContext2D, s: string, right: number, top: number, hgt: number) => {
  const step = hgt * 0.66;
  let x = right;
  for (let i = s.length - 1; i >= 0; i--) {
    const ch = s[i];
    if (ch === '.') { c.globalAlpha = 1; c.beginPath(); c.arc(x - hgt * 0.06, top + hgt - hgt * 0.06, hgt * 0.065, 0, Math.PI * 2); c.fill(); x -= hgt * 0.16; continue; }
    x -= step;
    drawSeg(c, ch, x, top, hgt);
  }
  c.globalAlpha = 1;
};


export const goldMaterial = (color = '#f0b45e', roughness = 0.2) =>
  new THREE.MeshPhysicalMaterial({color, metalness: 1, roughness, clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: 1.3});

export const makeRing = () => {
  const m = new THREE.Mesh(ringGeometry(), goldMaterial());
  m.castShadow = true;
  m.receiveShadow = true;
  m.rotation.order = 'YXZ';
  return m;
};

/** Карманные ювелирные весы 0.001 г: soft-touch корпус, стальная чаша, LCD с подсветкой, кнопки. */
export const makeJewelryScale = () => {
  const g = new THREE.Group();
  const H = 1.3;
  const body = new THREE.Mesh(
    new RoundedBoxGeometry(9, H, 12.4, 6, 0.5),
    new THREE.MeshPhysicalMaterial({color: '#232120', roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.35, envMapIntensity: 0.6}),
  );
  body.position.y = H / 2;
  body.castShadow = body.receiveShadow = true;
  g.add(body);

  // Стальная чаша с бортиком (профиль вращения) на короткой ножке
  const steel = new THREE.MeshPhysicalMaterial({color: '#d9d5cf', metalness: 1, roughness: 0.3, envMapIntensity: 1.1});
  const prof = [[0, 0], [3.0, 0], [3.25, 0.06], [3.32, 0.22], [3.22, 0.26], [3.05, 0.12], [0, 0.12]].map(([x, y]) => new THREE.Vector2(x, y));
  const pan = new THREE.Mesh(new THREE.LatheGeometry(prof, 128), steel);
  const PAN = {x: 0, z: -1.7, y: H + 0.14};
  pan.position.set(PAN.x, PAN.y, PAN.z);
  pan.castShadow = pan.receiveShadow = true;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.16, 48), new THREE.MeshStandardMaterial({color: '#141312', roughness: 0.6}));
  neck.position.set(PAN.x, H + 0.07, PAN.z);
  g.add(pan, neck);

  // LCD: тёплая подсветка, тёмные сегменты; утоплен под стеклом
  const lcd = canvasTexture(1024, 300);
  const lcdMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.58), new THREE.MeshBasicMaterial({map: lcd.tex, toneMapped: false}));
  lcdMesh.rotation.x = -Math.PI / 2;
  lcdMesh.position.set(0, H + 0.016, 3.3);
  const bezel = new THREE.Mesh(new RoundedBoxGeometry(5.9, 0.04, 2.0, 2, 0.12), new THREE.MeshPhysicalMaterial({color: '#0d0c0c', roughness: 0.1, clearcoat: 1, envMapIntensity: 0.8}));
  bezel.position.set(0, H - 0.012, 3.3);
  g.add(bezel, lcdMesh);
  const cover = new THREE.Mesh(new THREE.PlaneGeometry(5.9, 2.0), new THREE.MeshPhysicalMaterial({color: '#ffffff', transparent: true, opacity: 0.08, roughness: 0.05, clearcoat: 1, envMapIntensity: 1.2}));
  cover.rotation.x = -Math.PI / 2;
  cover.position.set(0, H + 0.03, 3.3);
  g.add(cover);

  // Кнопки и подписи
  const btnMat = new THREE.MeshPhysicalMaterial({color: '#3a3734', roughness: 0.45, clearcoat: 0.3});
  [-2.1, 0, 2.1].forEach((x) => {
    const b = new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.16, 0.62, 3, 0.07), btnMat);
    b.position.set(x, H + 0.06, 5.15);
    b.castShadow = true;
    g.add(b);
  });
  const lab = canvasTexture(1024, 128);
  lab.draw('l', (c, w, h) => {
    c.fillStyle = 'rgba(235,228,215,0.85)';
    c.font = `600 44px ${FONT}`;
    c.textAlign = 'center';
    ['ON/OFF', 'TARE', 'MODE'].forEach((s, i) => c.fillText(s, w / 2 + (i - 1) * 2.1 * (w / 7.6), 80));
  });
  const labMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 0.95), new THREE.MeshBasicMaterial({map: lab.tex, transparent: true}));
  labMesh.rotation.x = -Math.PI / 2;
  labMesh.position.set(0, H + 0.003, 5.9);
  g.add(labMesh);
  const mark = canvasTexture(512, 64);
  mark.draw('m', (c, w) => { c.fillStyle = 'rgba(235,228,215,0.5)'; c.font = `500 34px ${FONT}`; c.textAlign = 'center'; c.fillText('MAX 50 g  ·  d = 0.001 g', w / 2, 44); });
  const markMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.55), new THREE.MeshBasicMaterial({map: mark.tex, transparent: true}));
  markMesh.rotation.x = -Math.PI / 2;
  markMesh.position.set(0, H + 0.003, 2.0);
  g.add(markMesh);

  /** Показание: граммы (число). stable — значок стабилизации. */
  const setReading = (grams: number, stable: boolean) => {
    const txt = grams.toFixed(3);
    lcd.draw(txt + stable, (c, w, h) => {
      const bg = c.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#d9dccb');
      bg.addColorStop(1, '#c6cab6');
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#1c211c';
      drawSegNumber(c, txt.padStart(6, ' '), w - 170, 52, 196);
      c.font = `700 90px ${FONT}`;
      c.textAlign = 'left';
      c.fillText('g', w - 150, 244);
      if (stable) { c.font = `700 52px ${FONT}`; c.fillText('●', 46, 90); }
    });
  };
  setReading(0, true);
  return {group: g, setReading, panTop: PAN.y + 0.12, pan: PAN};
};

/** Мягкая контактная тень под предметом (поверх пола). */
export const contactShadow = (w: number, d: number, opacity = 0.45) => {
  const ct = canvasTexture(256, 256);
  ct.draw('s', (c, W, H) => {
    const g = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
    g.addColorStop(0, 'rgba(40,28,15,1)');
    g.addColorStop(0.55, 'rgba(40,28,15,0.55)');
    g.addColorStop(1, 'rgba(40,28,15,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({map: ct.tex, transparent: true, opacity, depthWrite: false}));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.01;
  return m;
};

/** Ювелирная бирка-«гантелька» с QR: бумага, хвостик с ниткой. Плоскость в XZ (лежит), длина по X. */
export const makeTag = (code = '0417', line = 'Au 585 · 3,420 г') => {
  const g = new THREE.Group();
  const tx = canvasTexture(640, 256);
  tx.draw('t', (c, w, h) => {
    c.fillStyle = '#fbfaf6';
    c.fillRect(0, 0, w, h);
    // QR (детерминированный узор)
    const q = 200, x0 = 28, y0 = 28, n = 21, cell = q / n;
    c.fillStyle = '#151515';
    let sd = 7;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      sd = (sd * 9301 + 49297) % 233280;
      const finder = (a: number, b: number) => a < 7 && b < 7;
      const inF = finder(i, j) || finder(n - 1 - i, j) || finder(i, n - 1 - j);
      let on = sd / 233280 > 0.52;
      if (inF) { const a = Math.min(i, n - 1 - i) < 7 ? Math.min(i, n - 1 - i) : i; const ii = i < 7 ? i : n - 1 - i; const jj = j < 7 ? j : n - 1 - j; on = ii === 0 || ii === 6 || jj === 0 || jj === 6 || (ii >= 2 && ii <= 4 && jj >= 2 && jj <= 4); void a; }
      if (on) c.fillRect(x0 + i * cell, y0 + j * cell, cell + 0.5, cell + 0.5);
    }
    c.fillStyle = '#151515';
    c.font = `700 64px ${FONT}`;
    c.fillText(code, 258, 100);
    c.font = `600 34px ${FONT}`;
    c.fillText(line, 258, 160);
    c.font = `500 26px ${FONT}`;
    c.fillStyle = '#6b655c';
    c.fillText('myskal', 258, 210);
  });
  const paper = new THREE.MeshStandardMaterial({map: tx.tex, roughness: 0.8, emissive: '#ffffff', emissiveMap: tx.tex, emissiveIntensity: 0.35}); // бумага не уходит в серое в тени
  const card = new THREE.Mesh(new RoundedBoxGeometry(2.5, 0.02, 1.0, 2, 0.008), [paper, paper, paper, paper, paper, paper]);
  card.castShadow = true;
  // «гантелька»: узкий хвостик к кольцу
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.02, 0.26), new THREE.MeshStandardMaterial({color: '#fbfaf6', roughness: 0.8, emissive: '#ffffff', emissiveIntensity: 0.35}));
  tail.position.x = -1.65;
  tail.castShadow = true;
  g.add(card, tail);
  return g;
};

/** Настольный термопринтер этикеток: светлый корпус, серая крышка, щель, лента-бирка выходит вперёд. */
export const makeLabelPrinter = () => {
  const g = new THREE.Group();
  const shell = new THREE.MeshPhysicalMaterial({color: '#f1eee8', roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.7});
  const lidM = new THREE.MeshPhysicalMaterial({color: '#e4e0d9', roughness: 0.35, clearcoat: 0.3, envMapIntensity: 0.7});
  const body = new THREE.Mesh(new RoundedBoxGeometry(7.6, 4.2, 9.0, 8, 1.1), shell);
  body.position.y = 2.1;
  // крышка — вкладыш сверху с тонким швом (не отдельная плита)
  const lid = new THREE.Mesh(new RoundedBoxGeometry(5.0, 0.12, 5.6, 4, 0.05), lidM);
  lid.position.set(0, 4.17, -0.7);
  const seam = new THREE.Mesh(new RoundedBoxGeometry(5.12, 0.08, 5.72, 4, 0.04), new THREE.MeshStandardMaterial({color: '#b5aea4', roughness: 0.7}));
  seam.position.set(0, 4.14, -0.7);
  const slot = new THREE.Mesh(new RoundedBoxGeometry(5.4, 0.3, 0.3, 2, 0.1), new THREE.MeshStandardMaterial({color: '#191716', roughness: 0.6}));
  slot.position.set(0, 3.2, 4.42);
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 40), new THREE.MeshPhysicalMaterial({color: '#e7e3dc', roughness: 0.3, clearcoat: 0.6}));
  btn.position.set(2.6, 4.2, 3.4);
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.12, 24), new THREE.MeshBasicMaterial({color: '#7fe08a', toneMapped: false}));
  led.rotation.x = -Math.PI / 2;
  led.position.set(1.8, 4.205, 3.55);
  g.add(seam);
  [body, lid, slot, btn].forEach((m) => { m.castShadow = true; m.receiveShadow = true; });
  g.add(body, lid, slot, btn, led, contactShadow(11, 13, 0.5));
  // бирка выходит из щели (наклон вниз-вперёд)
  const tag = makeTag();
  const tagPivot = new THREE.Group();
  tagPivot.position.set(0, 3.2, 4.4);
  tag.rotation.y = Math.PI / 2; // длина бирки вперёд (+Z), текст читается спереди
  tagPivot.add(tag);
  g.add(tagPivot);
  /** k 0..1 — сколько бирки вышло. */
  const setOut = (k: number) => {
    tag.visible = k > 0.001;
    tag.position.set(0, 0, -2.1 + k * 3.4);
    tagPivot.rotation.x = 0.18 * k;
  };
  setOut(0);
  return {group: g, setOut, slot: new THREE.Vector3(0, 3.2, 4.5)};
};

/** Ювелирный лоток-витрина: рамка, бархатные валики, кольца стоят в прорезях. empty — [ряд, место] пустой ячейки. */
export const makeRingTray = (rows = 6, perRow = 7, empty: [number, number] = [2, 3]) => {
  const g = new THREE.Group();
  const W = 17, D = rows * 1.55 + 1.4;
  const frameM = new THREE.MeshPhysicalMaterial({color: '#efe8dc', roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color('#fff4e0'), envMapIntensity: 0.6});
  const frame = new THREE.Mesh(new RoundedBoxGeometry(W, 1.3, D, 4, 0.35), frameM);
  frame.position.y = 0.65;
  frame.castShadow = frame.receiveShadow = true;
  g.add(frame, contactShadow(W * 1.25, D * 1.3, 0.45));
  const velvet = new THREE.MeshPhysicalMaterial({color: '#9c866b', roughness: 1, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color('#e9d6b8'), envMapIntensity: 0.4});
  const rollR = 0.7;
  const z0 = -D / 2 + 0.7 + rollR;
  for (let r = 0; r <= rows; r++) {
    const roll = new THREE.Mesh(new THREE.CapsuleGeometry(rollR, W - 1.4 - 2 * rollR, 8, 32), velvet);
    roll.rotation.z = Math.PI / 2;
    roll.position.set(0, 1.25, z0 + r * 1.55 - 0.77);
    roll.castShadow = roll.receiveShadow = true;
    g.add(roll);
  }
  const tints = ['#f0b45e', '#f0b45e', '#e8a67a', '#e9e4da', '#f0b45e', '#f3c06a'];
  const slots: THREE.Vector3[][] = [];
  let sd = 11;
  for (let r = 0; r < rows; r++) {
    slots.push([]);
    for (let i = 0; i < perRow; i++) {
      const x = -W / 2 + 1.6 + (i + 0.5) * ((W - 3.2) / perRow);
      const z = z0 + r * 1.55;
      const p = new THREE.Vector3(x, 1.25 + 0.15, z); // кольцо утоплено в прорезь
      slots[r].push(p);
      if (r === empty[0] && i === empty[1]) continue;
      sd = (sd * 9301 + 49297) % 233280;
      const ring = new THREE.Mesh(ringGeometry(), goldMaterial(tints[sd % tints.length], 0.18 + (sd % 5) * 0.02));
      ring.rotation.order = 'YXZ';
      ring.rotation.set(Math.PI / 2, (sd % 7 - 3) * 0.03, 0); // стоит в прорези, лицом к камере
      ring.scale.setScalar(0.9 + (sd % 4) * 0.04);
      ring.position.copy(p);
      ring.castShadow = true;
      g.add(ring);
    }
  }
  return {group: g, slots, emptySlot: slots[empty[0]][empty[1]]};
};
