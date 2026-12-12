// Gallery — стенд для проверки предметов библиотеки: каждый кадр 0..5 — своя ниша.
// node tools/stills.mjs Gallery 0 1 2 3 4 5 --gl angle --scale 0.5
import React from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame} from 'remotion';
import * as THREE from 'three';
import {Scene3D, type Cam, type LightPreset} from '../components/three/Scene3D';
import * as P from '../components/three/props';
import {marble, wood} from '../components/three/materials';

type Shot = {name: string; bg: string; floor: string; light: LightPreset; table?: 'marble' | 'oak' | 'walnut'; dof?: number; build: (s: THREE.Scene) => void; cam: Cam};
const put = (s: THREE.Scene, o: THREE.Object3D, x: number, z: number, ry = 0, y = 0) => { o.position.set(x, y, z); o.rotation.y = ry; s.add(o); return o; };
const table = (s: THREE.Scene, kind: 'marble' | 'oak' | 'walnut') => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(120, 1, 120), kind === 'marble' ? marble() : wood(kind));
  m.position.y = -0.5; m.receiveShadow = true; s.add(m);
};

const SHOTS: Shot[] = [
  {name: 'office', bg: '#e9e4dc', floor: '#e6e0d6', light: 'window', table: 'oak', dof: 0.0012,
    build: (s) => {
      const lap = P.makeLaptop({open: 110});
      lap.setScreen('a', (c, w, h) => { c.fillStyle = '#f6f3ee'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d1a16'; c.font = '700 90px Onest, Arial'; c.fillText('Баланс: 1 284 500 с', 120, 260); c.fillStyle = '#d8ac49'; for (let i = 0; i < 9; i++) c.fillRect(140 + i * 180, 1000 - (i * 53 % 500) - 120, 110, (i * 53 % 500) + 120); });
      put(s, lap.group, -6, -14, 0.25);
      put(s, P.makeDocument('Акт сверки', {table: true}), 8, 6, -0.18);
      const calc = P.makeCalculator(); calc.setDisplay('48 900'); put(s, calc.group, -14, 8, 0.3);
      put(s, P.makePen(), 3, 16, 0.6, 0);
      put(s, P.makeFolder().group, 20, -10, -0.4);
      put(s, P.makeCoffeeCup(), -20, -2, 0);
      put(s, P.makePlant(), 26, -26, 0);
    },
    cam: {fov: 30, pos: [0.0, 142.6, 103.8], look: [0, 0, -2], focus: [-12, 0, 8]}},
  {name: 'beauty', bg: '#f1e7e2', floor: '#efe4de', light: 'product', table: 'marble', dof: 0.0018,
    build: (s) => {
      put(s, P.makeNailPolish('#b3263a'), -6, 2, 0.4);
      put(s, P.makeNailPolish('#e7b7b0'), -1, -3, 0.1);
      put(s, P.makeCreamJar({label: 'SOFT'}), 7, 1, 0.3);
      put(s, P.makeDropperBottle(), 1, -10, 0);
      put(s, P.makeHandMirror(), -14, -8, 0.7);
      put(s, P.makeScissors({open: 18, handle: '#e3c07a'}).group, 4, 11, -0.3);
      put(s, P.makeComb(), -10, 12, 0.2);
    },
    cam: {fov: 30, pos: [0.0, 66.4, 82.8], look: [0, 2, 0], focus: [-1, 2, -1]}},
  {name: 'barber', bg: '#24201d', floor: '#2b2622', light: 'night', table: 'walnut', dof: 0.0016,
    build: (s) => {
      put(s, P.makeHairClipper(), -2, 2, 0.35);
      put(s, P.makeStraightRazor({open: 150}), 6, 12, -0.4);
      put(s, P.makeShavingBrush(), 10, -4, 0);
      put(s, P.makeComb('#8a5a3a'), -8, 12, 0.15);
      put(s, P.makeBarberPole().group, -16, -16, 0);
      put(s, P.makeScissors({open: 8}).group, -10, -4, 0.9);
    },
    cam: {fov: 30, pos: [7.2, 63.8, 87.4], look: [-2, 4, 0], focus: [-2, 2, 2]}},
  {name: 'dental', bg: '#e7eef0', floor: '#e3ebee', light: 'studio', dof: 0.0014,
    build: (s) => {
      put(s, P.makeTooth({scale: 1.1}), 0, -2, 0.5);
      put(s, P.makeToothbrush(), -10, 10, 0.5);
      put(s, P.makeDentalMirror(), 4, 12, -0.3);
      put(s, P.makeToothpaste({brand: 'DENTA'}), 12, 2, -1.2);
      put(s, P.makeAlignerCase(), -12, -6, 0.3);
    },
    cam: {fov: 30, pos: [0.0, 48.7, 92.0], look: [0, 5, 0], focus: [0, 6, -2]}},
  {name: 'commerce', bg: '#ece4d8', floor: '#e8dfd1', light: 'studio', dof: 0.0012,
    build: (s) => {
      const ph = P.makePhone({lying: false});
      ph.setScreen('a', (c, w, h) => { c.fillStyle = '#f6f2ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d1a16'; c.font = '700 96px Onest, Arial'; c.fillText('Запись', 90, 300); c.font = '500 56px Onest, Arial'; ['10:00  Стрижка', '11:30  Борода', '13:00  Окрашивание'].forEach((t, i) => { c.fillStyle = i === 1 ? '#d8ac49' : '#ffffff'; c.fillRect(70, 420 + i * 220, w - 140, 170); c.fillStyle = '#1d1a16'; c.fillText(t, 110, 525 + i * 220); }); });
      put(s, ph.group, -4, -2, 0.35);
      put(s, P.makePosTerminal().group, 10, -4, -0.3);
      put(s, P.makeBankCard({label: 'nurti'}), 3, 9, 0.4);
      put(s, P.makeReceipt(), 15, 10, -0.2);
      put(s, P.makeCoinStack(9), -12, 8, 0);
      put(s, P.makeGiftBox(), -15, -8, 0.4);
    },
    cam: {fov: 30, pos: [0.0, 61.2, 92.0], look: [0, 6, 0], focus: [-3, 7, -2]}},
  {name: 'glass', bg: '#e9e4dc', floor: '#e6e0d6', light: 'product',
    build: (s) => {
      put(s, P.makeLiquidGlass(), -5, 0, 0);
      put(s, P.makeCoffeeCup('#2b2a28'), 6, 0, 0.5);
      put(s, P.makeRing(), 0, 8, 0, 0.94).rotation.x = Math.PI / 2;
    },
    cam: {fov: 30, pos: [0.0, 31.6, 78.2], look: [0, 4, 0]}},
];

export const Gallery: React.FC = () => {
  const f = useCurrentFrame();
  const sh = SHOTS[Math.min(SHOTS.length - 1, f)];
  return (
    <AbsoluteFill style={{background: sh.bg}}>
      <Scene3D
        width={1080}
        height={1920}
        hdri={staticFile('hdri/studio_small_09_2k.hdr')}
        hdriRotation={40}
        light={sh.light}
        tone="neutral"
        floor={sh.table ? null : {color: sh.floor, roughness: 0.9}}
        fog={{color: sh.bg, near: 140, far: 320}}
        dof={sh.dof ? {aperture: sh.dof, maxblur: 0.012} : undefined}
        buildKey={'gal-' + sh.name}
        build={(s) => { if (sh.table) table(s, sh.table); sh.build(s); return null; }}
        update={() => sh.cam}
      />
      <div style={{position: 'absolute', left: 60, top: 1600, fontFamily: 'Onest, Arial', fontSize: 44, color: sh.light === 'night' ? '#f3e9dc' : '#2a241e', opacity: 0.7}}>{sh.name} · {sh.light}</div>
    </AbsoluteFill>
  );
};
