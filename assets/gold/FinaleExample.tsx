// Проверенный пример финала (рендер 2026-12-12): HDRI studio_small_09, падение кольца dropOnPedestal, боке CSS, счётчик веса.
// Положить как src/Root.tsx; нужен public/hdri/studio_small_09_2k.hdr.
import React from "react";
import { loadFont } from "@remotion/google-fonts/Onest";
import { AbsoluteFill, Composition, random, staticFile, useCurrentFrame } from "remotion";
import { GoldStudio, dropOnPedestal } from "./components/gold/GoldStudio";

const { fontFamily } = loadFont("normal", { weights: ["500", "800"], subsets: ["cyrillic", "latin"] });

const Bokeh: React.FC = () => (
  <>
    {Array.from({ length: 26 }, (_, i) => {
      const x = random(`bx${i}`) * 1080, y = 520 + random(`by${i}`) * 520, s = 30 + random(`bs${i}`) * 90;
      return <div key={i} style={{ position: "absolute", left: x - s / 2, top: y - s / 2, width: s, height: s, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,190,110,0.55), rgba(255,170,80,0) 70%)", filter: "blur(6px)" }} />;
    })}
  </>
);

const Finale: React.FC<{ hdr: boolean }> = ({ hdr }) => {
  const f = useCurrentFrame();
  const d = dropOnPedestal(f / 30);
  return (
    <AbsoluteFill style={{ background: "radial-gradient(80% 50% at 50% 48%, #4a3424, #120e0b 70%, #050504)", fontFamily }}>
      <Bokeh />
      <GoldStudio key="x" shape="ring" width={1080} height={1300} pedestal env="dark"
        hdri={hdr ? staticFile("hdri/studio_small_09_2k.hdr") : undefined} hdriRotation={f * 1.5} envIntensity={1.4} roughness={0.2}
        rot={d.rot} pos={[0, d.y, 0]} camera={{ fov: 22, pos: [0, 0.35, 11], look: [0, -0.7, 0] }}
        style={{ position: "absolute", top: 300 }} />
      <div style={{ position: "absolute", bottom: 330, left: 90, color: "#f3eee5", fontSize: 96, fontWeight: 800 }}>{(3.42 * d.weight).toFixed(3).replace(".", ",")} г</div>
    </AbsoluteFill>
  );
};

export const RemotionRoot: React.FC = () => (
  <Composition id="Finale" component={Finale} defaultProps={{ hdr: true }} durationInFrames={90} fps={30} width={1080} height={1920} />
);
