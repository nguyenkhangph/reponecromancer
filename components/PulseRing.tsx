"use client";

import { useEffect, useRef, useState } from "react";
import { ringDash } from "@/lib/ring";

export type PulseTone = "dead" | "alive" | "pending";

interface Props {
  value: number | null;
  tone: PulseTone;
  size?: number;
}

const R = 40;
const STROKE = 8;
const VIEW = 100; // viewBox is 0 0 100 100; centre at 50,50

// Arc colour per tone (references CSS variables)
const ARC_COLOR: Record<PulseTone, string> = {
  dead: "var(--blood)",
  alive: "var(--ecto)",
  pending: "var(--faint)",
};

// Glow filter id — unique per tone so they don't collide if multiple rings mount
const FILTER_ID: Record<PulseTone, string> = {
  dead: "pr-glow-dead",
  alive: "pr-glow-alive",
  pending: "pr-glow-pending",
};

export function PulseRing({ value, tone, size = 96 }: Props) {
  // On mount, animate from empty → target. Respect prefers-reduced-motion.
  const [displayed, setDisplayed] = useState<number | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
      setDisplayed(value);
      return;
    }

    // Start from empty then let the CSS transition drive to the real value.
    setDisplayed(null);
    // One rAF ensures the browser paints the empty state before we update.
    rafRef.current = requestAnimationFrame(() => {
      setDisplayed(value);
    });

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [value]);

  const { dasharray, dashoffset } = ringDash(displayed, R);
  const arcColor = ARC_COLOR[tone];
  const filterId = tone === "alive" ? FILTER_ID[tone] : undefined;
  const label = value === null ? "—" : `${value}%`;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${VIEW} ${VIEW}`}
      aria-label={`pulse ${label}`}
      role="img"
      style={{ display: "block", flexShrink: 0 }}
    >
      {/* Glow filter — only rendered for the alive tone */}
      {tone === "alive" && (
        <defs>
          <filter id={FILTER_ID.alive} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
      )}

      {/* Track ring */}
      <circle
        cx="50"
        cy="50"
        r={R}
        fill="none"
        stroke="var(--line)"
        strokeWidth={STROKE}
      />

      {/* Arc — rotated so it starts at 12 o'clock */}
      <circle
        cx="50"
        cy="50"
        r={R}
        fill="none"
        stroke={arcColor}
        strokeWidth={STROKE}
        strokeLinecap="round"
        strokeDasharray={dasharray}
        strokeDashoffset={dashoffset}
        transform="rotate(-90 50 50)"
        filter={filterId ? `url(#${filterId})` : undefined}
        style={{
          transition: "stroke-dashoffset 1.2s cubic-bezier(.2,.8,.2,1)",
        }}
      />

      {/* Centre label */}
      <text
        x="50"
        y="50"
        dominantBaseline="central"
        textAnchor="middle"
        fill={arcColor}
        fontFamily="var(--mono)"
        fontWeight="bold"
        fontSize="18"
      >
        {value === null ? "—" : value}
      </text>
    </svg>
  );
}
