"use client";

import { Ecg } from "./bits";
import { ExhumeForm } from "./ExhumeForm";
import { useStrings } from "../lib/i18n";
import { ReanimationGraph } from "./ReanimationGraph";
import type { ReanimationNode } from "./ReanimationGraph";

/** Split heroH1 around heroH1Em and render the em inline. */
function H1({ full, em }: { full: string; em: string }) {
  const idx = full.indexOf(em);
  if (idx === -1) {
    // em not found — render full string with no em (shouldn't happen)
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

interface HeroSectionProps {
  graphNodes?: ReanimationNode[];
}

export function HeroSection({ graphNodes = [] }: HeroSectionProps) {
  const s = useStrings();
  return (
    <section className="hero">
      <div className="wrap">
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
        {graphNodes.length > 0 && (
          <ReanimationGraph nodes={graphNodes} repo="crypt-keeper" />
        )}
      </div>
      <div style={{ marginTop: 40 }}>
        <Ecg alive />
      </div>
    </section>
  );
}
