/**
 * Pure math for the PulseRing SVG gauge.
 * No DOM, no React — safe in tests and engine code.
 */

export interface RingDash {
  dasharray: string;
  dashoffset: number;
}

/**
 * Compute the stroke-dasharray and stroke-dashoffset for a circular arc gauge.
 *
 * @param value  health score (0–100); null means unknown / pending
 * @param r      circle radius in SVG user units
 */
export function ringDash(value: number | null, r: number): RingDash {
  const circumference = 2 * Math.PI * r;
  const clamped = value === null ? 0 : Math.max(0, Math.min(100, value));
  const filled = (clamped / 100) * circumference;
  const dashoffset = circumference - filled;
  return {
    dasharray: `${circumference.toFixed(4)} ${circumference.toFixed(4)}`,
    dashoffset,
  };
}
