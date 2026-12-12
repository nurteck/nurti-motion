// Scene3D.tsx — живая three.js-сцена с настоящими предметами и золотом.
// Один общий WebGL-рендерер (из GoldStudio), HDRI-отражения, мягкие тени, пол-столешница,
// наборы света (light), тональная кривая (tone), глубина резкости камеры (dof).
// build() один раз собирает объекты, update() каждый кадр двигает их от времени t → детерминированно.

import React, {useLayoutEffect, useMemo, useRef, useState} from 'react';
import {cancelRender, continueRender, delayRender, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {BokehPass} from 'three/examples/jsm/postprocessing/BokehPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {getShared, loadHdri} from '../gold/GoldStudio';

/** Камера кадра. focus — точка, на которую наведена резкость (по умолчанию look). */
export type Cam = {fov: number; pos: [number, number, number]; look: [number, number, number]; focus?: [number, number, number]};

/**
 * Наборы света:
 *  studio  — тёплый ключ сверху-слева с мягкой тенью + небо/пол (светлые продуктовые сцены, по умолчанию)
 *  product — трёхточечный: ключ + заполняющий + контровой обвод (предмет «отделяется» от фона)
 *  window  — дневной боковой свет из окна, длинные мягкие тени (салоны, кабинеты, офис)
 *  night   — тёмная сцена: слабый тёплый контровой и рисующий сверху (финалы, премиум)
 */
export type LightPreset = 'studio' | 'product' | 'window' | 'night';

export type Scene3DProps<T> = {
  width: number;
  height: number;
  hdri: string;
  hdriRotation?: number;
  exposure?: number;
  light?: LightPreset;
  tone?: 'aces' | 'neutral' | 'agx'; // neutral — честные цвета товара; aces — плотнее контраст; agx — мягкие пересветы
  floor?: {color: string; y?: number; roughness?: number} | null; // столешница, ловит тени
  fog?: {color: string; near: number; far: number};
  /** Глубина резкости: aperture ~0.0005–0.004 (больше — сильнее размытие), maxblur 0.005–0.02. Только для непрозрачной сцены (fog задан). */
  dof?: {aperture: number; maxblur?: number};
  build: (s: THREE.Scene) => T;
  update: (objs: T, t: number, s: THREE.Scene) => Cam;
  buildKey: string;
  style?: React.CSSProperties;
};

const deg = (d: number) => (d * Math.PI) / 180;

const addLights = (s: THREE.Scene, preset: LightPreset) => {
  const shadowed = (color: string, I: number, pos: [number, number, number], radius = 12) => {
    const l = new THREE.DirectionalLight(color, I);
    l.position.set(...pos);
    l.castShadow = true;
    l.shadow.mapSize.set(4096, 4096);
    l.shadow.radius = radius;
    l.shadow.blurSamples = 16;
    l.shadow.bias = -0.0005;
    l.shadow.normalBias = 0.04;
    const sc = l.shadow.camera as THREE.OrthographicCamera;
    sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 80;
    s.add(l, l.target);
    return l;
  };
  const plain = (color: string, I: number, pos: [number, number, number]) => {
    const l = new THREE.DirectionalLight(color, I);
    l.position.set(...pos);
    s.add(l, l.target);
  };
  if (preset === 'studio') {
    shadowed('#fff0dc', 2.6, [-6, 22, 10]);
    s.add(new THREE.HemisphereLight('#fffaf0', '#c9b393', 0.35));
  } else if (preset === 'product') {
    shadowed('#fff2e2', 2.4, [-8, 20, 12]);
    plain('#e8eeff', 0.7, [14, 8, 10]); // заполняющий, холодноватый
    plain('#ffd9a8', 2.2, [4, 10, -18]); // контровой — обвод по краю
    s.add(new THREE.HemisphereLight('#fffaf3', '#bfae94', 0.25));
  } else if (preset === 'window') {
    shadowed('#f4f7ff', 3.2, [26, 14, 6], 18); // окно справа, длинные тени
    s.add(new THREE.HemisphereLight('#f3f6ff', '#d8c8ae', 0.5));
  } else {
    shadowed('#ffcf94', 1.4, [-3, 18, 4], 10);
    plain('#ff9f5a', 2.6, [0, 6, -16]);
    s.add(new THREE.HemisphereLight('#2a2420', '#0d0b0a', 0.15));
  }
};

export function Scene3D<T>({width, height, hdri, hdriRotation = 0, exposure = 1, light = 'studio', tone = 'aces', floor, fog, dof, build, update, buildKey, style}: Scene3DProps<T>) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  const [handle] = useState(() => delayRender('scene3d'));
  const [env, setEnv] = useState<THREE.Texture | null>(null);
  useLayoutEffect(() => {
    const h = delayRender('hdri');
    loadHdri(hdri).then((e) => { setEnv(e); continueRender(h); }).catch((e) => cancelRender(e));
  }, [hdri]);

  const built = useMemo(() => {
    const s = new THREE.Scene();
    if (fog) s.fog = new THREE.Fog(fog.color, fog.near, fog.far);
    addLights(s, light);
    if (floor) {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({color: floor.color, roughness: floor.roughness ?? 0.85, metalness: 0}));
      f.rotation.x = -Math.PI / 2;
      f.position.y = floor.y ?? 0;
      f.receiveShadow = true;
      s.add(f);
    }
    return {s, objs: build(s)};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildKey]);

  const post = useMemo(() => {
    if (!dof || !fog) return null;
    const {renderer} = getShared('light');
    const cam = new THREE.PerspectiveCamera(30, width / height, 0.1, 400);
    const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(width, height, {type: THREE.HalfFloatType, samples: 4}));
    const rp = new RenderPass(built.s, cam);
    const bokeh = new BokehPass(built.s, cam, {focus: 20, aperture: dof.aperture, maxblur: dof.maxblur ?? 0.01});
    composer.addPass(rp);
    composer.addPass(bokeh);
    composer.addPass(new OutputPass());
    return {composer, cam, bokeh};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildKey, dof?.aperture, dof?.maxblur, width, height]);

  useLayoutEffect(() => {
    if (!env) return;
    const t = frame / fps;
    built.s.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) { // Basic-материалы (табло, этикетки) без отражений
        if (m.envMap !== env) { m.envMap = env; m.needsUpdate = true; }
        m.envMapRotation.set(0, deg(hdriRotation), 0);
      }
    });
    const cam = update(built.objs, t, built.s);
    const {renderer} = getShared('light');
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.toneMapping = tone === 'neutral' ? THREE.NeutralToneMapping : tone === 'agx' ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = exposure;
    renderer.setClearColor(fog?.color ?? 0x000000, fog ? 1 : 0);
    const c = post ? post.cam : new THREE.PerspectiveCamera(cam.fov, width / height, 0.1, 400);
    const dist = Math.hypot(cam.pos[0] - cam.look[0], cam.pos[1] - cam.look[1], cam.pos[2] - cam.look[2]);
    c.near = Math.max(0.1, dist * 0.05); // точность глубины: near растёт с дистанцией
    c.far = Math.max(200, dist * 4);
    c.fov = cam.fov;
    c.aspect = width / height;
    c.position.set(...cam.pos);
    c.lookAt(...cam.look);
    c.updateProjectionMatrix();
    if (post) {
      const f = new THREE.Vector3(...(cam.focus ?? cam.look));
      (post.bokeh.uniforms as Record<string, {value: number}>).focus.value = c.position.distanceTo(f);
      post.composer.setSize(width, height);
      post.composer.render();
    } else {
      renderer.render(built.s, c);
    }
    renderer.toneMapping = THREE.ACESFilmicToneMapping; // общий рендерер: вернуть как было для GoldStudio
    const ctx = ref.current?.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(renderer.domElement, 0, 0, width, height);
    }
    continueRender(handle);
  });
  return <canvas ref={ref} width={width} height={height} style={{width, height, ...style}} />;
}

/** Текстура из canvas 2D (табло, этикетки, экраны). draw перерисовывает, только если ключ изменился. */
export const canvasTexture = (w: number, h: number) => {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  let last = '';
  return {
    tex,
    canvas: cv,
    draw: (key: string, fn: (g: CanvasRenderingContext2D, w: number, h: number) => void) => {
      if (key === last) return;
      last = key;
      const g = cv.getContext('2d')!;
      g.clearRect(0, 0, w, h);
      fn(g, w, h);
      tex.needsUpdate = true;
    },
  };
};
