"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Ecg } from "./bits";
import { ExhumeForm } from "./ExhumeForm";
import { useStrings } from "../lib/i18n";
import { ReanimationGraph } from "./ReanimationGraph";
import type { ReanimationNode } from "@/lib/reanimation";

/** Load GalvanizeScene only on the client, after the text has rendered. */
const GalvanizeScene = dynamic(
  () => import("./GalvanizeScene").then((m) => m.GalvanizeScene),
  { ssr: false, loading: () => null },
);

/** Split heroH1 around heroH1Em and render the em inline. */
function H1({ full, em }: { full: string; em: string }) {
  const idx = full.indexOf(em);
  if (idx === -1) {
    return <h1>{full}</h1>;
  }
  const before = full.slice(0, idx);
  const after = full.slice(idx + em.length);
  return (
    <h1>
      {before}
      <em>{em}</em>
      {after}
    </h1>
  );
}

/** Returns true once we know WebGL is available in the current browser. */
function useWebGL(): boolean {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    try {
      const cv = document.createElement("canvas");
      const ctx = cv.getContext("webgl") ?? cv.getContext("experimental-webgl");
      setOk(ctx !== null);
    } catch {
      setOk(false);
    }
  }, []);
  return ok;
}

/** True when viewport ≥ 900px. */
function useWide(): boolean {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 900px)");
    setWide(mq.matches);
    const handler = (e: MediaQueryListEvent) => setWide(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);
  return wide;
}

/** True when prefers-reduced-motion is set. */
function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);
  return reduced;
}

interface HeroSectionProps {
  graphNodes?: ReanimationNode[];
}

export function HeroSection({ graphNodes = [] }: HeroSectionProps) {
  const s = useStrings();
  const webgl = useWebGL();
  const wide = useWide();
  const reduced = useReducedMotion();

  // Show 3D scene only when all conditions are met
  const show3D = wide && webgl && !reduced && graphNodes.length > 0;

  return (
    <section className="hero">
      <div className="wrap hero-wrap">
        {/* Left column — copy + form */}
        <div>
          <span className="eyebrow">Resurrection lab · online</span>
          <H1 full={s.heroH1} em={s.heroH1Em} />
          <p className="lede">{s.lede}</p>
          <p className="sub-line">{s.subLine}</p>
          <ExhumeForm label={s.analyzeBtn} />
          <ol className="steps-list">
            {s.steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
          <div className="not-box">
            <h4 className="not-box-heading">{s.notBoxHeading}</h4>
            <ul>
              {s.notBox.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right column — 3D or 2D graphic */}
        {graphNodes.length > 0 && (
          <div className="hero-graphic">
            {show3D ? (
              <>
                <GalvanizeScene nodes={graphNodes} repo="crypt-keeper" />
                <p className="reanim-label">
                  crypt-keeper-cli · synthetic specimen
                </p>
              </>
            ) : (
              <ReanimationGraph nodes={graphNodes} repo="crypt-keeper" />
            )}
          </div>
        )}
      </div>
      <div style={{ marginTop: 40 }}>
        <Ecg alive />
      </div>
    </section>
  );
}
