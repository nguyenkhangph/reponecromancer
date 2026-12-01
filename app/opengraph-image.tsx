import { ImageResponse } from "next/og";
import type { ReactElement } from "react";

export const runtime = "nodejs";
export const alt =
  "RepoNecromancer — raise dead repos, and say how much is proven";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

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
          background: "rgba(141,255,92,0.06)",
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
          background: "rgba(141,255,92,0.06)",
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
          background: "#050807",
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
              color: "#8dff5c",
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
              color: "#efe6d2",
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
              color: "#8dff5c",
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
                stroke="#8dff5c"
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
                background: "rgba(141,255,92,0.10)",
                border: "1px solid rgba(141,255,92,0.35)",
                borderRadius: 100,
                padding: "10px 22px",
                fontFamily: "monospace",
                fontSize: 20,
                fontWeight: 600,
                color: "#8dff5c",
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
                background: "rgba(141,255,92,0.08)",
                border: "1px solid rgba(141,255,92,0.28)",
                borderRadius: 100,
                padding: "10px 22px",
                fontFamily: "monospace",
                fontSize: 20,
                fontWeight: 600,
                color: "#efe6d2",
                letterSpacing: "0.04em",
              }}
            >
              13 tried · 2 rose in CI
            </div>

            {/* Pill 3 — purple border */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                background: "rgba(169,131,255,0.10)",
                border: "1px solid #a983ff",
                borderRadius: 100,
                padding: "10px 22px",
                fontFamily: "monospace",
                fontSize: 20,
                fontWeight: 600,
                color: "#a983ff",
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
