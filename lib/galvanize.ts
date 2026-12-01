/**
 * Pure timing logic for the galvanize animation step.
 * No DOM, no Three.js — safe to import in tests.
 */

export const CYCLE_MS = 11000;

/** How long each individual strike phase lasts (ms). */
const DARK_MS = 800;
const STRIKE_MS = 900;
const STRIKE_LAND_MS = 450; // arc reaches 1.0 at this point within a strike
const HOLD_MS = 2500;
const FADE_MS = 900;

/** Total cycle length for n nodes. */
export function cycleMs(n: number): number {
  return DARK_MS + n * STRIKE_MS + HOLD_MS + FADE_MS;
}

export type Phase = "dark" | "strikes" | "hold" | "fade";

export interface GalvanizeState {
  /** Index of the dependency currently being struck, or null. */
  active: number | null;
  /** 0→1 progress of the current lightning strike. */
  arc: number;
  /** lit[i] is true once the strike on node i has landed (arc reached 1). */
  lit: boolean[];
  phase: Phase;
}

/**
 * Compute the full galvanize state from an elapsed time `tMs` and a list of nodes.
 *
 * @param tMs   Elapsed milliseconds (taken modulo cycleMs(nodes.length)).
 * @param nodes The dependency nodes; only `.healed` is used here.
 */
export function galvanizeState(
  tMs: number,
  nodes: { healed: boolean }[],
): GalvanizeState {
  const n = nodes.length;
  const cycle = cycleMs(n);
  const t = ((tMs % cycle) + cycle) % cycle; // always positive

  const lit = Array<boolean>(n).fill(false);

  // ── dark phase ──────────────────────────────────────────────────────────────
  if (t < DARK_MS) {
    return { phase: "dark", active: null, arc: 0, lit };
  }

  // ── strikes phase ───────────────────────────────────────────────────────────
  const strikeStart = DARK_MS;
  const strikeEnd = DARK_MS + n * STRIKE_MS;

  if (t < strikeEnd) {
    const elapsed = t - strikeStart;
    const strikeIndex = Math.floor(elapsed / STRIKE_MS);
    const withinStrike = elapsed - strikeIndex * STRIKE_MS;

    // All previous nodes are lit
    for (let i = 0; i < strikeIndex; i++) lit[i] = true;

    // Current node lit if arc has landed
    const arc = Math.min(withinStrike / STRIKE_LAND_MS, 1);
    if (withinStrike >= STRIKE_LAND_MS) {
      lit[strikeIndex] = true;
    }

    return {
      phase: "strikes",
      active: strikeIndex,
      arc,
      lit,
    };
  }

  // ── hold phase ──────────────────────────────────────────────────────────────
  const holdEnd = strikeEnd + HOLD_MS;
  if (t < holdEnd) {
    for (let i = 0; i < n; i++) lit[i] = true;
    return { phase: "hold", active: null, arc: 1, lit };
  }

  // ── fade phase ──────────────────────────────────────────────────────────────
  for (let i = 0; i < n; i++) lit[i] = true;
  return { phase: "fade", active: null, arc: 1, lit };
}
