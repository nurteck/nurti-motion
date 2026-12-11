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
  rot?: [number, number, number]; // поворот объекта, градусы (можно считать от кадра снаружи)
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
const ringGeometry = () => {
  // Обручальное кольцо comfort-fit: профиль (скруглённый прямоугольник) вращается вокруг оси Y.
  const pts: THREE.Vector2[] = [];
  const rIn = 0.78, t = 0.16, h = 0.34, n = 48;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = rIn + t / 2 + (t / 2) * Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.55);
    const y = (h / 2) * Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.55);
    pts.push(new THREE.Vector2(x, y));
  }
  const g = new THREE.LatheGeometry(pts, 160);
  g.rotateX(Math.PI / 2); // кольцо стоит «лицом» к камере
  return g;
};
const geometryFor = (shape: GoldShape): THREE.BufferGeometry => {
  if (shape === 'ring') return ringGeometry();
  if (shape === 'coin') {
    const g = new THREE.CylinderGeometry(1, 1, 0.16, 128, 1);
    g.rotateX(Math.PI / 2);
    return g;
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
const getShared = (kind: 'light' | 'dark' = 'dark') => {
  if (!renderer) {
    const canvas = document.createElement('canvas');
    renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, preserveDrawingBuffer: true});
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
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
const loadHdri = (url: string) => {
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
  color = '#f0c36a',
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
    s.add(obj);
    let ped: THREE.Group | null = null;
    if (pedestal) {
      ped = new THREE.Group();
      const top = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.35, 128), new THREE.MeshPhysicalMaterial({color: '#2a2622', metalness: 0.6, roughness: 0.35}));
      const rim = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.05, 16, 160), new THREE.MeshPhysicalMaterial({color: '#c9874a', metalness: 1, roughness: 0.25}));
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.17;
      ped.add(top, rim);
      ped.position.y = -1.25;
      s.add(ped);
      const key = new THREE.SpotLight('#ffe0b8', 40, 20, deg(28), 0.6);
      key.position.set(0, 6, 3);
      s.add(key);
    }
    return {s, obj, mat};
  }, [shape, color, roughness, pedestal, env, envIntensity]);

  useLayoutEffect(() => {
    if (hdri && !hdrTex) return; // ждём HDRI, кадр не отдаём
    if (hdrTex) scene.s.environment = hdrTex;
    scene.s.environmentRotation.set(0, deg(hdriRotation), 0);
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
    const r = rot ?? [12, (frame / fps) * spin, 0];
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
 * Физика падения на подиум для финала (кольцо падает и раскачивается, как монета).
 * t — секунды от начала падения. Возвращает y (единицы сцены), наклон и долю «веса» 0..1 для счётчика.
 */
export const dropOnPedestal = (t: number, opt: {from?: number; floor?: number; g?: number; bounce?: number} = {}) => {
  const from = opt.from ?? 4, floor = opt.floor ?? -0.35, g = opt.g ?? 30, e = opt.bounce ?? 0.28;
  const tHit = Math.sqrt((2 * (from - floor)) / g);
  if (t < tHit) return {y: from - 0.5 * g * t * t, tilt: 0, wobble: 0, weight: 0, hit: false};
  const v0 = g * tHit * e;
  const tb = t - tHit;
  const tUp = (2 * v0) / g;
  const y = tb < tUp ? floor + v0 * tb - 0.5 * g * tb * tb : floor;
  // раскачивание «монеты» на ребре: затухающий синус с растущей частотой
  const wobble = Math.exp(-tb * 1.6) * Math.sin(tb * (9 + tb * 6)) * 38;
  // вес «доезжает» с перелётами, как реальные весы
  const weight = 1 - Math.exp(-tb * 3.2) * Math.cos(tb * 7);
  return {y, tilt: wobble, wobble, weight: Math.min(1.02, Math.max(0, weight)), hit: true, tHit};
};
