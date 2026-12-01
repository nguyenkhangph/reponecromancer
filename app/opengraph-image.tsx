import { ImageResponse } from "next/og";
import type { ReactElement } from "react";

export const runtime = "nodejs";
export const alt =
  "RepoNecromancer — raise dead repos, and say how much is proven";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// next/og renders in a canvas — CSS variables are unavailable, so hex/rgba values are intentional here.
const OG = {
  bg: "#18141A",
  ecto: "#5CB39A",
  bone: "#EFE7DA",
  kiro: "#B4A0FF",
  ectoGrid: "rgba(92,179,154,0.06)",
  ectoPill: "rgba(92,179,154,0.10)",
  ectoPillBorder: "rgba(92,179,154,0.35)",
  ectoPill2: "rgba(92,179,154,0.08)",
  ectoPill2Border: "rgba(92,179,154,0.28)",
  kiroPill: "rgba(180,160,255,0.10)",
};

export default function Image() {
  // Grid lines: 48px spacing across 1200x630
  const gridLines: ReactElement[] = [];
  for (let x = 0; x <= 1200; x += 48) {
    gridLines.push(
      <div
        key={`vg-${x}`}
        style={{
          position: "absolute",
          left: x,
          top: 0,
          width: 1,
          height: 630,
          background: OG.ectoGrid,
        }}
      />
    );
  }
  for (let y = 0; y <= 630; y += 48) {
    gridLines.push(
      <div
        key={`hg-${y}`}
        style={{
          position: "absolute",
          left: 0,
          top: y,
          width: 1200,
          height: 1,
          background: OG.ectoGrid,
        }}
      />
    );
  }

  return new ImageResponse(
    (
      <div
        style={{
          position: "relative",
          width: 1200,
          height: 630,
          background: OG.bg,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          justifyContent: "flex-start",
          overflow: "hidden",
        }}
      >
        {/* Grid */}
        {gridLines}

        {/* Content layer */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: 1200,
            height: 630,
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            justifyContent: "flex-start",
            padding: "72px 80px 64px",
          }}
        >
          {/* Eyebrow */}
          <div
            style={{
              fontFamily: "monospace",
              fontSize: 18,
              fontWeight: 400,
              color: OG.ecto,
              letterSpacing: "0.12em",
              marginBottom: 36,
            }}
          >
            KIROWEEN 2026 · RESURRECTION
          </div>

          {/* Title line 1 */}
          <div
            style={{
              fontFamily: "sans-serif",
              fontSize: 76,
              fontWeight: 700,
              color: OG.bone,
              lineHeight: 1.08,
              marginBottom: 4,
            }}
          >
            Raise dead repos —
          </div>

          {/* Title line 2 */}
          <div
            style={{
              fontFamily: "sans-serif",
              fontSize: 76,
              fontWeight: 700,
              color: OG.ecto,
              lineHeight: 1.08,
            }}
          >
            and say how much is proven.
          </div>

          {/* ECG / heartbeat line */}
          <div
            style={{
              position: "absolute",
              left: 0,
              bottom: 130,
              width: 1200,
              height: 80,
              display: "flex",
            }}
          >
            <svg
              viewBox="0 0 1200 80"
              width="1200"
              height="80"
              style={{ overflow: "visible" }}
            >
              <path
                d="M0,40 L180,40 L210,40 L225,10 L240,70 L255,15 L270,55 L285,40 L340,40 L370,40 L385,10 L400,70 L415,15 L430,55 L445,40 L540,40 L555,10 L570,70 L585,15 L600,55 L615,40 L1200,40"
                stroke={OG.ecto}
                strokeWidth="2.5"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.72"
              />
            </svg>
          </div>

          {/* Bottom pills row */}
          <div
            style={{
              position: "absolute",
              left: 80,
              bottom: 56,
              display: "flex",
              flexDirection: "row",
              gap: 16,
              alignItems: "center",
            }}
          >
            {/* Pill 1 */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                background: OG.ectoPill,
                border: `1px solid ${OG.ectoPillBorder}`,
                borderRadius: 100,
                padding: "10px 22px",
                fontFamily: "monospace",
                fontSize: 20,
                fontWeight: 600,
                color: OG.ecto,
                letterSpacing: "0.04em",
              }}
            >
              0/10 → 10/10
            </div>

            {/* Pill 2 */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                background: OG.ectoPill2,
                border: `1px solid ${OG.ectoPill2Border}`,
                borderRadius: 100,
                padding: "10px 22px",
                fontFamily: "monospace",
                fontSize: 20,
                fontWeight: 600,
                color: OG.bone,
                letterSpacing: "0.04em",
              }}
            >
              14 tried · 3 rose in CI
            </div>

            {/* Pill 3 — violet border */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                background: OG.kiroPill,
                border: `1px solid ${OG.kiro}`,
                borderRadius: 100,
                padding: "10px 22px",
                fontFamily: "monospace",
                fontSize: 20,
                fontWeight: 600,
                color: OG.kiro,
                letterSpacing: "0.04em",
              }}
            >
              Built with Kiro
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
