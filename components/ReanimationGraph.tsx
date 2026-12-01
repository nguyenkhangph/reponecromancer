"use client";

import { useEffect, useReducer, useRef } from "react";

export interface ReanimationNode {
  name: string;
  status: string;
  healed: boolean;
}

interface Props {
  nodes: ReanimationNode[];
  repo: string;
}

// SVG layout constants
const CX = 160;
const CY = 160;
const RING_R = 110;
const REPO_R = 20;
const NODE_R = 14;

// Animation timing (ms)
const PULSE_PER_EDGE = 700;  // time to travel one edge
const HOLD_MS = 2000;
const FADE_MS = 600;
const TOTAL_CYCLE = (nodes: number) => nodes * PULSE_PER_EDGE + HOLD_MS + FADE_MS;

function nodeAngle(i: number, total: number): number {
  // Start from top (-90°), evenly spaced
  return (-Math.PI / 2) + (2 * Math.PI * i) / total;
}

function nodePos(i: number, total: number) {
  const a = nodeAngle(i, total);
  return { x: CX + RING_R * Math.cos(a), y: CY + RING_R * Math.sin(a) };
}

// Tombstone glyph as a small SVG path centred at 0,0
function Tombstone({ x, y }: { x: number; y: number }) {
  const w = 8, h = 10, arch = 4;
  return (
    <g transform={`translate(${x},${y})`} aria-hidden="true">
      <rect x={-w / 2} y={-h / 2 + arch} width={w} height={h - arch} rx="1"
        fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path
        d={`M${-w / 2},${-h / 2 + arch} a${arch},${arch} 0 0 1 ${w},0`}
        fill="none" stroke="currentColor" strokeWidth="1.2" />
    </g>
  );
}

type Phase = "idle" | "pulsing" | "hold" | "fade";

interface AnimState {
  phase: Phase;
  activeEdge: number; // index of the edge whose pulse is in flight (-1 = none)
  lit: boolean[];     // which dep nodes have been revealed
  opacity: number;    // 0–1, used during fade
}

type Action =
  | { type: "START"; count: number }
  | { type: "NEXT_EDGE"; index: number; count: number }
  | { type: "HOLD" }
  | { type: "FADE" }
  | { type: "RESET"; count: number };

function init(count: number): AnimState {
  return { phase: "idle", activeEdge: -1, lit: Array(count).fill(false), opacity: 1 };
}

function reducer(state: AnimState, action: Action): AnimState {
  switch (action.type) {
    case "START":
      return { phase: "pulsing", activeEdge: 0, lit: Array(action.count).fill(false), opacity: 1 };
    case "NEXT_EDGE": {
      const lit = [...state.lit];
      if (action.index > 0) lit[action.index - 1] = true;
      if (action.index >= action.count) {
        return { ...state, phase: "hold", activeEdge: -1, lit: Array(action.count).fill(true) };
      }
      return { ...state, phase: "pulsing", activeEdge: action.index, lit };
    }
    case "HOLD":
      return { ...state, phase: "hold", activeEdge: -1 };
    case "FADE":
      return { ...state, phase: "fade" };
    case "RESET":
      return init(action.count);
    default:
      return state;
  }
}

export function ReanimationGraph({ nodes: rawNodes, repo }: Props) {
  // Cap at 10 nodes
  const nodes = rawNodes.slice(0, 10);
  const count = nodes.length;

  const [state, dispatch] = useReducer(reducer, count, init);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);

  // Clear any pending timers
  function clear() {
    if (timerRef.current != null) clearTimeout(timerRef.current);
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
  }

  useEffect(() => {
    // Check for prefers-reduced-motion — show final state only
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) {
      dispatch({ type: "NEXT_EDGE", index: count, count });
      return;
    }

    function runCycle() {
      dispatch({ type: "START", count });

      let edge = 0;

      function step() {
        edge++;
        dispatch({ type: "NEXT_EDGE", index: edge, count });
        if (edge < count) {
          timerRef.current = setTimeout(step, PULSE_PER_EDGE);
        } else {
          // All edges done → hold
          timerRef.current = setTimeout(() => {
            dispatch({ type: "FADE" });
            timerRef.current = setTimeout(() => {
              dispatch({ type: "RESET", count });
              // Brief pause then loop
              timerRef.current = setTimeout(runCycle, 400);
            }, FADE_MS);
          }, HOLD_MS);
        }
      }

      timerRef.current = setTimeout(step, PULSE_PER_EDGE);
    }

    // Small initial delay so the page renders before animation starts
    timerRef.current = setTimeout(runCycle, 800);

    return () => clear();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  if (count === 0) return null;

  const { phase, activeEdge, lit, opacity } = state;

  return (
    <div className="reanim-wrap" aria-label={`Dependency reanimation diagram for ${repo}`}>
      <svg
        viewBox="0 0 320 320"
        width="320"
        height="320"
        className="reanim-svg"
        aria-hidden="true"
        style={{ opacity: phase === "fade" ? 0 : 1, transition: phase === "fade" ? `opacity ${FADE_MS}ms ease` : "none" }}
      >
        {/* Edges (lines from dep nodes to centre) */}
        {nodes.map((node, i) => {
          const pos = nodePos(i, count);
          const isActive = phase === "pulsing" && activeEdge === i;
          const isLit = lit[i] || phase === "hold";

          return (
            <g key={`edge-${i}`}>
              {/* Static thin edge */}
              <line
                x1={pos.x} y1={pos.y}
                x2={CX} y2={CY}
                stroke={isLit
                  ? (node.healed ? "var(--ecto)" : "var(--blood)")
                  : "var(--faint)"}
                strokeWidth="1"
                opacity={isLit ? 0.5 : 0.25}
              />
              {/* Animated pulse dot */}
              {isActive && (
                <PulseDot x1={pos.x} y1={pos.y} x2={CX} y2={CY} duration={PULSE_PER_EDGE} />
              )}
            </g>
          );
        })}

        {/* Dep nodes */}
        {nodes.map((node, i) => {
          const pos = nodePos(i, count);
          const isLit = lit[i] || phase === "hold";
          const color = isLit
            ? (node.healed ? "var(--ecto)" : "var(--blood)")
            : "var(--faint)";
          const glowId = `glow-${i}`;

          return (
            <g key={`node-${i}`}>
              {node.healed && isLit && (
                <defs>
                  <filter id={glowId} x="-50%" y="-50%" width="200%" height="200%">
                    <feGaussianBlur stdDeviation="4" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
              )}
              <circle
                cx={pos.x} cy={pos.y}
                r={NODE_R}
                fill="var(--panel)"
                stroke={color}
                strokeWidth={isLit ? 1.5 : 1}
                filter={node.healed && isLit ? `url(#${glowId})` : undefined}
              />
              {/* Tombstone when not yet lit */}
              {!isLit && (
                <g color="var(--faint)">
                  <Tombstone x={pos.x} y={pos.y} />
                </g>
              )}
              {/* Package name label */}
              <text
                x={pos.x}
                y={pos.y + NODE_R + 11}
                textAnchor="middle"
                fontSize="8"
                fontFamily="var(--mono)"
                fill={isLit ? color : "var(--faint)"}
              >
                {node.name}
              </text>
              {/* "needs you" tag for unhealed, revealed nodes */}
              {!node.healed && isLit && (
                <text
                  x={pos.x}
                  y={pos.y - NODE_R - 4}
                  textAnchor="middle"
                  fontSize="7"
                  fontFamily="var(--mono)"
                  fill="var(--blood)"
                  opacity="0.85"
                >
                  needs you
                </text>
              )}
            </g>
          );
        })}

        {/* Centre repo node */}
        <circle cx={CX} cy={CY} r={REPO_R + 4} fill="var(--ecto-dim)" />
        <circle cx={CX} cy={CY} r={REPO_R} fill="var(--panel)" stroke="var(--ecto)" strokeWidth="1.5" />
        <text
          x={CX} y={CY + 4}
          textAnchor="middle"
          fontSize="8"
          fontFamily="var(--mono)"
          fill="var(--ecto)"
        >
          {repo.length > 10 ? repo.slice(0, 9) + "…" : repo}
        </text>
      </svg>
      <p className="reanim-label">
        crypt-keeper-cli · synthetic specimen
      </p>
    </div>
  );
}

// A dot that travels from (x1,y1) to (x2,y2) over `duration` ms using CSS animation.
function PulseDot({
  x1, y1, x2, y2, duration,
}: {
  x1: number; y1: number; x2: number; y2: number; duration: number;
}) {
  // Use a keyframe via inline style on a <circle> with animateMotion
  return (
    <circle r="3.5" fill="var(--ecto)" opacity="0.9"
      style={{ filter: "drop-shadow(0 0 4px var(--ecto))" }}>
      <animateMotion
        dur={`${duration}ms`}
        repeatCount="1"
        fill="freeze"
        path={`M${x1},${y1} L${x2},${y2}`}
      />
    </circle>
  );
}
