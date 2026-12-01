import { ImageResponse } from "next/og";

export const CERT_SIZE = { width: 1200, height: 630 };

export interface CertData {
  title: string;
  subtitle: string;
  pulseBefore: number;
  pulseAfter: number;
  testsBefore: string;
  testsAfter: string;
  footnote: string;
}

// next/og renders in a canvas — CSS variables are unavailable, so hex values are intentional here.
const C = { bg: "#18141A", panel: "#241E24", line: "#3a3036", ecto: "#5CB39A", blood: "#E0473F", bone: "#EFE7DA", muted: "#A39890", kiro: "#B4A0FF" };

/** "Death → Rebirth" certificate used as the Open Graph image for labs. */
export function certificate(d: CertData) {
  const col = (label: string, color: string, word: string, pulse: number, tests: string) => (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, border: `2px solid ${color}`, borderRadius: 20, padding: "26px 32px", background: C.panel }}>
      <div style={{ fontSize: 22, color: C.muted, letterSpacing: 4 }}>{label}</div>
      <div style={{ fontSize: 76, fontWeight: 800, color, marginTop: 4 }}>{word}</div>
      <div style={{ display: "flex", fontSize: 30, color: C.bone, marginTop: 10 }}>pulse {pulse}%</div>
      <div style={{ display: "flex", fontSize: 30, color: C.bone }}>tests {tests}</div>
    </div>
  );
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: C.bg, padding: "48px 60px", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <svg width="54" height="54" viewBox="0 0 64 64">
              <path d="M22 8h20l10 16-6 32H18L12 24z" fill="none" stroke={C.bone} strokeWidth="3.6" strokeLinejoin="round" />
              <path d="M36 15L24 35h10l-6 18 16-24H34l6-14z" fill={C.ecto} />
            </svg>
            <div style={{ fontSize: 26, color: C.bone, letterSpacing: 6 }}>REPONECROMANCER · CERTIFICATE OF RESURRECTION</div>
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 60, fontWeight: 800, color: C.bone, marginTop: 36 }}>{d.title}</div>
        <div style={{ display: "flex", fontSize: 26, color: C.muted, marginTop: 6 }}>{d.subtitle}</div>
        <div style={{ display: "flex", gap: 28, marginTop: 36, alignItems: "center" }}>
          {col("BEFORE", C.blood, "RIP", d.pulseBefore, d.testsBefore)}
          <div style={{ display: "flex", fontSize: 64, color: C.ecto }}>→</div>
          {col("AFTER", C.ecto, "RISEN", d.pulseAfter, d.testsAfter)}
        </div>
        <div style={{ display: "flex", marginTop: "auto", justifyContent: "space-between", fontSize: 22, color: C.muted }}>
          <div style={{ display: "flex" }}>{d.footnote}</div>
          <div style={{ display: "flex", color: C.kiro }}>Kiroween 2026 · Resurrection</div>
        </div>
      </div>
    ),
    CERT_SIZE,
  );
}
