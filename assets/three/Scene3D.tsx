// Scene3D.tsx — живая three.js-сцена с настоящими предметами (весы, принтер, витрина) и золотом.
// Один общий WebGL-рендерер (из GoldStudio), HDRI-отражения, мягкие тени, пол-столешница.
// build() один раз собирает объекты, update() каждый кадр двигает их от времени t → детерминированно.

import React, {useLayoutEffect, useMemo, useRef, useState} from 'react';
import {cancelRender, continueRender, delayRender, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {getShared, loadHdri} from '../gold/GoldStudio';

export type Cam = {fov: number; pos: [number, number, number]; look: [number, number, number]};

export type Scene3DProps<T> = {
  width: number;
  height: number;
  hdri: string;
  hdriRotation?: number;
  exposure?: number;
  floor?: {color: string; y?: number; roughness?: number} | null; // столешница, ловит тени
  fog?: {color: string; near: number; far: number};
  build: (s: THREE.Scene) => T;
  update: (objs: T, t: number, s: THREE.Scene) => Cam;
  buildKey: string;
  style?: React.CSSProperties;
};

const deg = (d: number) => (d * Math.PI) / 180;

export function Scene3D<T>({width, height, hdri, hdriRotation = 0, exposure = 1, floor, fog, build, update, buildKey, style}: Scene3DProps<T>) {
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
    // Свет: тёплый ключевой с мягкой тенью сверху-слева, холодноватое заполнение, небо/пол.
    const key = new THREE.DirectionalLight('#fff0dc', 2.6);
    key.position.set(-6, 22, 10);
    key.castShadow = true;
    key.shadow.mapSize.set(4096, 4096);
    key.shadow.radius = 12;
    key.shadow.blurSamples = 16;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.04;
    const sc = key.shadow.camera as THREE.OrthographicCamera;
    sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 60;
    s.add(key, key.target);
    s.add(new THREE.HemisphereLight('#fffaf0', '#c9b393', 0.35));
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
    // PCFSoft (VSM даёт полосы-«изолинии» на больших плоскостях)
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.toneMappingExposure = exposure;
    renderer.setClearColor(fog?.color ?? 0x000000, fog ? 1 : 0);
    const c = new THREE.PerspectiveCamera(cam.fov, width / height, 0.1, 200);
    c.position.set(...cam.pos);
    c.lookAt(...cam.look);
    renderer.render(built.s, c);
    const ctx = ref.current?.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(renderer.domElement, 0, 0, width, height);
    }
    continueRender(handle);
  });
  return <canvas ref={ref} width={width} height={height} style={{width, height, ...style}} />;
}

/** Текстура из canvas 2D (табло, этикетки). draw вызывается при каждом изменении ключа. */
export const canvasTexture = (w: number, h: number) => {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  let last = '';
  return {
    tex,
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
