// GoldStudio.tsx — объёмное золото в three.js со «студийным» светом софтбоксов (стиль myskal v6).
// Два способа:
//  1) Спрайт: отрендерить один раз в PNG с прозрачным фоном и дальше двигать <Img> в CSS-сцене
//     (быстро, как капля и украшения в v6):  npx remotion still GoldSprite out/gold-drop.png --props='{"shape":"drop"}'
//     Для поворота — серия кадров: npx remotion render GoldSprite public/gold/ring-%04d.png --sequence --image-format=png
//  2) Живой 3D-кадр: <GoldStudio> прямо в сцене (финал: кольцо падает на подиум, вес растёт).
// Детерминизм: всё считается от props/кадра; один WebGL-рендерер на модуль (а не на сцену).
// Рендер: --gl=angle (или swangle без GPU). Нужны пакеты: three, @types/three (одной версии).

import React, {useLayoutEffect, useMemo, useRef, useState} from 'react';
import {cancelRender, continueRender, delayRender, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js';

export type GoldShape = 'drop' | 'ring' | 'coin' | 'bar';

export type GoldProps = {
  shape: GoldShape;
  width?: number; // размер канваса, px
  height?: number;
  // Поворот, градусы: [наклон X, поворот вокруг вертикали Y (поворотный стол), крен Z]. Порядок YXZ.
  // Кольцо и монета в покое ЛЕЖАТ плашмя (ось вверх): [0, y, 0]. Стоят лицом к камере: [90, 0, 0].
  rot?: [number, number, number];
  pos?: [number, number, number]; // позиция объекта в мире (единицы сцены, ~1 = размер объекта)
  spin?: number; // градусов в секунду вокруг Y (если rot не задан снаружи)
  color?: string; // цвет металла; ACES приглушает — подбирай по кадру
  roughness?: number;
  exposure?: number;
  background?: string | null; // null — прозрачный (для спрайтов)
  pedestal?: boolean; // тёмный подиум с медным ободом (финал)
  env?: 'light' | 'dark';
  // Фотореализм: HDRI-окружение (.hdr, equirect) из public/, например staticFile('hdri/studio_small_09_2k.hdr').
  // CC0-карты: polyhaven.com/hdris (скачивать только с согласия пользователя). Если задано — заменяет студию env.
  hdri?: string;
  hdriRotation?: number; // поворот окружения вокруг Y, градусы — двигает блики по металлу
  envIntensity?: number; // сила отражений (по умолчанию 1.25) // окружение: light — светлая тёплая студия (золото в светлых сценах), dark — тёмная студия с софтбоксами (финал)
  camera?: {fov?: number; pos?: [number, number, number]; look?: [number, number, number]};
};

// ---------- геометрия ----------
/** Размеры кольца (единицы сцены): внутренний радиус, толщина стенки, ширина шинки. */
export const RING = {rIn: 0.78, t: 0.16, h: 0.34};
export const ringGeometry = () => {
  // Обручальное кольцо comfort-fit: профиль (скруглённый прямоугольник) вращается вокруг оси Y.
  const pts: THREE.Vector2[] = [];
  const rIn = RING.rIn, t = RING.t, h = RING.h, n = 48;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = rIn + t / 2 + (t / 2) * Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.55);
    const y = (h / 2) * Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.55);
    pts.push(new THREE.Vector2(x, y));
  }
  return new THREE.LatheGeometry(pts, 160); // ось вверх = лежит плашмя
};
const geometryFor = (shape: GoldShape): THREE.BufferGeometry => {
  if (shape === 'ring') return ringGeometry();
  if (shape === 'coin') {
    return new THREE.CylinderGeometry(1, 1, 0.16, 128, 1);
  }
  if (shape === 'bar') {
    const g = new THREE.BoxGeometry(1.6, 0.5, 0.8, 8, 8, 8);
    return g;
  }
  return new THREE.SphereGeometry(0.9, 128, 96); // капля
};

// ---------- общий рендерер и окружение (один на модуль) ----------
let renderer: THREE.WebGLRenderer | null = null;
const envs: Partial<Record<'light' | 'dark', THREE.Texture>> = {};
export const getShared = (kind: 'light' | 'dark' = 'dark') => {
  if (!renderer) {
    const canvas = document.createElement('canvas');
    renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, preserveDrawingBuffer: true});
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }
  if (envs[kind]) return {renderer, env: envs[kind]!};
  // Студия: тёмная комната + яркие софтбоксы. Отражения софтбоксов и делают золото объёмным.
  const studio = new THREE.Scene();
  // light: комната цвета слоновой кости — золото отражает светлое и остаётся золотым на светлом фоне.
  studio.background = new THREE.Color(kind === 'light' ? '#b89a6e' : '#1a1410');
  const box = (w: number, h: number, x: number, y: number, z: number, I: number, warm = '#fff1dc') => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(warm).multiplyScalar(I), side: THREE.DoubleSide}));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    studio.add(m);
  };
  box(6, 2.2, 0, 5, 3, 3.2); // верхний ключевой
  box(2, 6, -6, 1, 1, 2.2); // левый стрип
  box(2, 6, 6, 0.5, -1, 1.6, '#ffd9a8'); // правый тёплый стрип
  box(8, 1.2, 0, -3, 5, 0.9); // нижний заполняющий (блик по низу)
  box(3, 3, 0, 1, -7, 1.2, '#ffcf8a'); // контровой
  const pmrem = new THREE.PMREMGenerator(renderer!);
  if (kind === 'light') { box(14, 3, 0, -5, 0, 1.4, '#f6e7c8'); box(14, 4, 0, 0, 7, 1.1, '#fff3de'); }
  const env = pmrem.fromScene(studio, 0.035).texture; // ОДИН раз на тип: fromScene течёт при повторных вызовах
  pmrem.dispose();
  envs[kind] = env;
  return {renderer, env};
};

const hdriCache = new Map<string, Promise<THREE.Texture>>();
export const loadHdri = (url: string) => {
  if (!hdriCache.has(url)) {
    hdriCache.set(
      url,
      new HDRLoader().loadAsync(url).then((tex) => {
        tex.mapping = THREE.EquirectangularReflectionMapping;
        const pm = new THREE.PMREMGenerator(getShared().renderer);
        const env = pm.fromEquirectangular(tex).texture; // один раз на файл
        pm.dispose();
        tex.dispose();
        return env;
      }),
    );
  }
  return hdriCache.get(url)!;
};

const deg = (d: number) => (d * Math.PI) / 180;

/** Живой 3D-кадр с золотым объектом. Всё от кадра → детерминированно. */
export const GoldStudio: React.FC<GoldProps & {style?: React.CSSProperties}> = ({
  shape,
  width = 1080,
  height = 1080,
  rot,
  pos = [0, 0, 0],
  spin = 40,
  color = '#f0b45e', // тёплое «ювелирное» золото; ACES и HDRI сдвигают тон — сверяй по кадру
  roughness = 0.24,
  exposure = 1.05,
  background = null,
  pedestal = false,
  env = 'dark',
  hdri,
  hdriRotation = 0,
  envIntensity = 1.25,
  camera = {},
  style,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  const [handle] = useState(() => delayRender('gold'));
  const [hdrTex, setHdrTex] = useState<THREE.Texture | null>(null);
  useLayoutEffect(() => {
    if (!hdri) return;
    const h = delayRender('hdri ' + hdri);
    loadHdri(hdri)
      .then((t) => {
        setHdrTex(t);
        continueRender(h);
      })
      .catch((e) => cancelRender(e));
  }, [hdri]);

  const scene = useMemo(() => {
    const {env: envTex} = getShared(env);
    const s = new THREE.Scene();
    s.environment = envTex;
    const mat = new THREE.MeshPhysicalMaterial({color, metalness: 1, roughness, clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: envIntensity});
    const obj = new THREE.Mesh(geometryFor(shape), mat);
    obj.castShadow = true;
    obj.rotation.order = 'YXZ'; // поворотный стол поверх наклона
    s.add(obj);
    let ped: THREE.Group | null = null;
    if (pedestal) {
      ped = new THREE.Group();
      const top = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.35, 128), new THREE.MeshPhysicalMaterial({color: '#151311', metalness: 0.2, roughness: 0.42, envMapIntensity: 0.05}));
      top.receiveShadow = true;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.05, 16, 160), new THREE.MeshPhysicalMaterial({color: '#c9874a', metalness: 1, roughness: 0.25}));
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.17;
      ped.add(top, rim);
      ped.position.y = -1.25;
      s.add(ped);
      // Рисующий тёплый свет сверху + контактная тень: без неё предмет «висит» над подиумом.
      const key = new THREE.SpotLight('#ffc98a', 28, 20, deg(20), 0.75, 1.2);
      key.position.set(0.6, 6.5, 1.5);
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.radius = 6;
      key.shadow.bias = -0.0004;
      s.add(key);
      // Тёплый контровой обвод по краю подиума
      const rimL = new THREE.PointLight('#ff9a4a', 12, 8);
      rimL.position.set(0, -1.35, -3.0); // ниже верхней грани: светит только обод, не столешницу
      s.add(rimL);
    }
    return {s, obj, mat};
  }, [shape, color, roughness, pedestal, env, envIntensity]);

  useLayoutEffect(() => {
    if (hdri && !hdrTex) return; // ждём HDRI, кадр не отдаём
    // Окружение назначаем КАЖДОМУ материалу: в three r163+ material.envMapIntensity не действует
    // на scene.environment — без этого подиум отражает студию на полную и белеет.
    const envNow = hdrTex ?? getShared(env).env;
    scene.s.environment = null;
    scene.s.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && 'envMap' in m && m.envMap !== envNow) {
        m.envMap = envNow;
        m.needsUpdate = true;
      }
    });
    scene.s.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && 'envMapRotation' in m) m.envMapRotation.set(0, deg(hdriRotation), 0);
    });
    const {renderer} = getShared(env);
    renderer.setPixelRatio(window.devicePixelRatio || 1);
    renderer.setSize(width, height, false);
    renderer.toneMappingExposure = exposure;
    renderer.setClearColor(background ? new THREE.Color(background) : 0x000000, background ? 1 : 0);
    const cam = new THREE.PerspectiveCamera(camera.fov ?? 30, width / height, 0.1, 100);
    const cp = camera.pos ?? [0, 0.6, 6];
    cam.position.set(cp[0], cp[1], cp[2]);
    const lk = camera.look ?? [0, 0, 0];
    cam.lookAt(lk[0], lk[1], lk[2]);
    const r = rot ?? (shape === 'ring' || shape === 'coin' ? [75, (frame / fps) * spin, 0] : [12, (frame / fps) * spin, 0]);
    scene.obj.rotation.set(deg(r[0]), deg(r[1]), deg(r[2]));
    scene.obj.position.set(pos[0], pos[1], pos[2]);
    renderer.render(scene.s, cam);
    const ctx = ref.current?.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.drawImage(renderer.domElement, 0, 0, ctx.canvas.width, ctx.canvas.height);
    }
    continueRender(handle);
  });

  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  return <canvas ref={ref} width={width * dpr} height={height * dpr} style={{width, height, ...style}} />;
};

/**
 * Физика для финала «кольцо падает на подиум» (как монета Эйлера): падение с кувырком, удар,
 * затухающее раскачивание с ускоряющейся прецессией, кольцо ложится плашмя. Вес «доезжает» снизу.
 * t — секунды от начала падения. Возвращает rot ([X, Y, Z] для GoldStudio, порядок YXZ), y центра кольца,
 * weight 0..1 для счётчика и момент удара tHit (на него — звук удара).
 * floor — высота верхней грани подиума (для pedestal по умолчанию -1.075).
 */
export const dropOnPedestal = (
  t: number,
  opt: {from?: number; floor?: number; g?: number; tilt0?: number; spinY?: number; settle?: number} = {},
) => {
  const from = opt.from ?? 3.2, floor = opt.floor ?? -1.075, g = opt.g ?? 22, tilt0 = opt.tilt0 ?? 62, spinY = opt.spinY ?? 25;
  const R = RING.rIn + RING.t, hh = RING.h / 2;
  const lift = (tiltDeg: number) => R * Math.sin(deg(tiltDeg)) + hh * Math.cos(deg(tiltDeg)); // высота центра над полом
  const tHit = Math.sqrt((2 * (from - floor - lift(tilt0))) / g);
  if (t < tHit) {
    const k = t / tHit;
    const tilt = tilt0 + (1 - k) * 140; // кувырок в воздухе, к удару — ровно tilt0
    return {rot: [tilt, spinY * t, 0] as [number, number, number], y: from - 0.5 * g * t * t, weight: 0, tHit, hit: false};
  }
  const tb = t - tHit;
  const tilt = tilt0 * Math.exp(-tb * 1.9) * (1 + 0.08 * Math.sin(tb * 22) * Math.exp(-tb * 4)); // дребезг удара + затухание
  const prec = spinY * tHit + 360 * (0.9 * tb + 0.35 * tb * tb) * Math.exp(-Math.max(0, tb - 1.6) * 0.8); // прецессия ускоряется, потом гаснет
  const bounce = Math.max(0, Math.sin(Math.min(1, tb / 0.16) * Math.PI)) * 0.12 * Math.exp(-tb * 6);
  const sr = opt.settle ?? 2.6; // скорость успокоения весов: 2.6 — ~1.5 с, 6 — ~0.8 с
  const weight = 1 - Math.exp(-tb * sr) * (1 + tb * sr); // монотонно, без отката
  return {rot: [tilt, prec, 0] as [number, number, number], y: floor + lift(tilt) + bounce, weight: Math.max(0, weight), tHit, hit: true};
};
