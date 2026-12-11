// Пример (проверен рендером): стеклянная плита + капля, попадающая в кнопку через project(), заголовок blur, финал с кольцом.
// Финалу нужен public/hdri/studio_small_09_2k.hdr (из Documents/nurti-assets/hdri, CC0 Poly Haven).
// Положить как src/Root.tsx в пустой проект (или взять сцены). Красный круг и синяя точка — отладка попадания, удалить.
import React from "react";
import { loadFont } from "@remotion/google-fonts/Onest";
import { AbsoluteFill, Composition, interpolate, useCurrentFrame, Easing, staticFile } from "remotion";
import { Stage3D, Node3D, GlassPlate, TileField } from "./components/glass/Glass";
import { project, Pose } from "./components/glass/space3d";
import { GoldStudio, dropOnPedestal } from "./components/gold/GoldStudio";
import { KineticText } from "./components/KineticText";

const { fontFamily } = loadFont("normal", { weights: ["500", "700", "800"], subsets: ["cyrillic", "cyrillic-ext", "latin"] });
const W = 1080, H = 1920, P = 2200;

const GlassTest: React.FC<{ noDrop?: boolean }> = ({ noDrop }) => {
  const f = useCurrentFrame();
  const t = interpolate(f, [0, 60], [0, 1], { extrapolateRight: "clamp", easing: Easing.bezier(0.16, 1, 0.3, 1) });
  const world: Pose = { rx: 8 - 4 * t, ry: -14 + 10 * t, z: -80 * t };
  const plate: Pose = { y: -260, rx: 6, ry: 0, rz: -2 };
  const btn = { u: 0, v: 210 }; // центр кнопки в системе плиты
  const p = project([world, plate], btn.u, btn.v, { perspective: P, width: W, height: H });
  const drop = 120 * p.k;
  return (
    <AbsoluteFill style={{ background: "radial-gradient(120% 80% at 50% 30%, #fbf5ea, #efe3cf)", fontFamily }}>
      <Stage3D perspective={P}><TileField frame={f} width={W} height={H} focusZ={-1200} /></Stage3D>
      <Stage3D perspective={P}>
        <Node3D pose={world}>
          <GlassPlate w={760} h={560} pose={plate}>
            <div style={{ padding: 44, color: "#1c1712" }}>
              <div style={{ fontSize: 22, letterSpacing: 3, color: "#8a7a62", fontWeight: 700 }}>ПРИЁМКА</div>
              <div style={{ fontSize: 52, fontWeight: 800, marginTop: 10 }}>Кольцо · ңөү</div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 34, marginTop: 30 }}><span>Вес</span><b>3,420 г</b></div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 34, marginTop: 14 }}><span>Итого</span><b>18 878 с</b></div>
            </div>
            <div style={{ position: "absolute", left: 380 - 300, top: 280 + 210 - 40, width: 600, height: 80, borderRadius: 22, background: "linear-gradient(180deg,#f2cf72,#d6a640)", display: "grid", placeItems: "center", fontSize: 30, fontWeight: 700, color: "#3b2a0c" }}>Печать бирки</div>
            <div style={{ position: "absolute", left: 380 - 4, top: 280 + 210 - 4, width: 8, height: 8, background: "#00f", borderRadius: 4 }} />
          </GlassPlate>
        </Node3D>
      </Stage3D>
      {!noDrop && <GoldStudio shape="drop" env="light" width={260} height={260} style={{ position: "absolute", left: p.x - 130 * (drop / 120), top: p.y - 130 * (drop / 120) - 60, transform: `scale(${drop / 120})`, transformOrigin: "50% 50%" }} />}
      <div style={{ position: "absolute", left: p.x - 6, top: p.y - 6, width: 12, height: 12, border: "2px solid red", borderRadius: 6 }} />
      <div style={{ position: "absolute", top: 1350, width: "100%", textAlign: "center" }}>
        <KineticText text="Взвешивайте" mode="blur" start={0.2} stagger={0.04} style={{ fontSize: 120, fontWeight: 800, color: "#16120d", letterSpacing: -3 }} />
        <div style={{ fontSize: 38, color: "#6f6352", marginTop: 8 }}>вес сам попадает в систему</div>
      </div>
    </AbsoluteFill>
  );
};

const Finale: React.FC = () => {
  const f = useCurrentFrame();
  const d = dropOnPedestal(f / 30);
  return (
    <AbsoluteFill style={{ background: "radial-gradient(90% 60% at 50% 45%, #3a2c20, #0d0b09)", fontFamily }}>
      <GoldStudio shape="ring" width={1080} height={1300} pedestal background={null} rot={d.rot} pos={[0, d.y, 0]} camera={{ fov: 22, pos: [0, 0.35, 11], look: [0, -0.7, 0] }} hdri={staticFile("hdri/studio_small_09_2k.hdr")} hdriRotation={f * 1.5} style={{ position: "absolute", top: 300 }} />
      <div style={{ position: "absolute", bottom: 330, left: 90, color: "#fff", fontSize: 96, fontWeight: 800 }}>{(3.42 * d.weight).toFixed(3).replace(".", ",")} г</div>
    </AbsoluteFill>
  );
};

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="GlassTest" component={GlassTest} durationInFrames={90} fps={30} width={W} height={H} />
    <Composition id="Finale" component={Finale} durationInFrames={90} fps={30} width={W} height={H} />
  </>
);
