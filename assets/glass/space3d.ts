// space3d.ts — CSS 3D без WebGL: позы, камера и ТОЧНАЯ проекция точки плиты на экран.
// Идея из myskal v6: сцена собрана из CSS-слоёв с perspective, камеру считаем своей математикой,
// поэтому объект (золотая капля, курсор) попадает в кнопку на наклонённой плите пиксель в пиксель.
//
// Модель: контейнер-сцена с perspective P и perspective-origin в центре кадра.
// Внутри — цепочка вложенных элементов, у каждого transform = poseCss(pose), transform-origin: center.
// project(chain, u, v) возвращает экранные координаты точки (u, v) последнего элемента цепочки,
// где (u, v) — пиксели от ЦЕНТРА этого элемента (x вправо, y вниз), z = 0.
//
// Матрицы совпадают со спецификацией CSS Transforms (ось y вниз), порядок как в строке transform:
// translate3d → rotateX → rotateY → rotateZ → scale. Не меняй порядок в poseCss без project().

export type Pose = {
  x?: number; y?: number; z?: number; // px, относительно центра родителя
  rx?: number; ry?: number; rz?: number; // градусы
  s?: number; // масштаб
};

type V3 = [number, number, number];
const rad = (d: number) => (d * Math.PI) / 180;

export const poseCss = (p: Pose): string =>
  `translate3d(${p.x ?? 0}px, ${p.y ?? 0}px, ${p.z ?? 0}px) rotateX(${p.rx ?? 0}deg) rotateY(${p.ry ?? 0}deg) rotateZ(${p.rz ?? 0}deg) scale(${p.s ?? 1})`;

// Применить позу к точке (в системе элемента, от его центра) → точка в системе родителя (от центра родителя).
const apply = (p: Pose, v: V3): V3 => {
  let [x, y, z] = v;
  const s = p.s ?? 1;
  x *= s; y *= s; z *= s;
  // rotateZ
  let a = rad(p.rz ?? 0);
  [x, y] = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  // rotateY (CSS: [cos 0 sin; 0 1 0; -sin 0 cos])
  a = rad(p.ry ?? 0);
  [x, z] = [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];
  // rotateX (CSS: [1 0 0; 0 cos -sin; 0 sin cos])
  a = rad(p.rx ?? 0);
  [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
  return [x + (p.x ?? 0), y + (p.y ?? 0), z + (p.z ?? 0)];
};

/**
 * Экранная точка для (u, v) внутри последнего элемента цепочки.
 * chain — позы от внешнего (камера/мир) к внутреннему (плита), все элементы центрированы в родителе.
 * Возвращает x, y в пикселях кадра и масштаб перспективы k (для размера объекта в этой точке).
 */
export const project = (
  chain: Pose[],
  u: number,
  v: number,
  opt: {perspective: number; width: number; height: number; w?: number},
) => {
  let pt: V3 = [u, v, opt.w ?? 0];
  for (let i = chain.length - 1; i >= 0; i--) pt = apply(chain[i], pt);
  const k = opt.perspective / (opt.perspective - pt[2]);
  return {x: opt.width / 2 + pt[0] * k, y: opt.height / 2 + pt[1] * k, k, z: pt[2]};
};

/** Плавная интерполяция поз (для камеры «через ключи»). t в 0..1. */
export const mixPose = (a: Pose, b: Pose, t: number): Pose => {
  const m = (k: keyof Pose) => (a[k] ?? (k === 's' ? 1 : 0)) + ((b[k] ?? (k === 's' ? 1 : 0)) - (a[k] ?? (k === 's' ? 1 : 0))) * t;
  return {x: m('x'), y: m('y'), z: m('z'), rx: m('rx'), ry: m('ry'), rz: m('rz'), s: m('s')};
};
