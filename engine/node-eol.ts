/**
 * Node.js EOL reference data and helpers.
 * Browser-safe: no fs, no network.
 * source: endoflife.date/nodejs  fetchedAt: 2026-11-29
 */

export const NODE_EOL_TABLE: Record<number, string> = {
  //  major → ISO EOL date       source: endoflife.date/nodejs  fetchedAt: 2026-11-29
   0: "2011-07-01",
   4: "2018-04-30",
   5: "2016-06-30",
   6: "2019-04-30",
   7: "2017-06-30",
   8: "2019-12-31",
   9: "2018-06-30",
  10: "2021-04-30",
  11: "2019-06-01",
  12: "2022-04-30",
  13: "2020-06-01",
  14: "2023-04-30",
  15: "2021-06-01",
  16: "2024-09-11",
  17: "2022-06-01",
  18: "2025-04-30",
  19: "2023-06-01",
  20: "2026-04-30",
  21: "2024-06-01",
  22: "2027-04-30",
  23: "2025-06-01",
  24: "2028-04-30", // provisional
};

/** EOL date (ISO string) for a given Node major, or undefined if unknown. */
export function eolOf(major: number): string | undefined {
  return NODE_EOL_TABLE[major];
}

/**
 * All integer Node majors a semver range can resolve to, up to the table ceiling.
 *
 * Handles patterns common in 2010–2016 repos:
 *   "0.10", "18.x", "^20", "~20", "^20.0.0", "~16.14.0",
 *   ">=18", ">=18 <21", ">=0.10.0", ">=0.10.0 <1",
 *   "v0.10", "^0.10 || ^4"
 *
 * "||" alternatives are split and each arm is resolved independently; the
 * union of all arms is returned.
 *
 * ^ and ~ always pin to a single major regardless of whether a minor/patch is
 * present (^4.0.0 → major 4 only).
 *
 * ">=0.x" without an explicit upper bound is treated as an open lower bound
 * (floor major 0, ceiling = table ceiling) so that stateOf can classify it as
 * "floor-eol" rather than "all-eol".
 */
export function majorsFromRange(range: string): number[] {
  const ceiling = Math.max(...Object.keys(NODE_EOL_TABLE).map(Number));

  // Handle "||" by resolving each arm and taking the union.
  if (range.includes("||")) {
    const seen = new Set<number>();
    const union: number[] = [];
    for (const arm of range.split("||")) {
      for (const m of majorsFromRange(arm)) {
        if (!seen.has(m)) { seen.add(m); union.push(m); }
      }
    }
    return union.sort((a, b) => a - b);
  }

  // Strip leading whitespace and a leading "v".
  const r = range.trim().replace(/^v/, "");

  // Pattern: exact "0.10", "0.10.x", "0.10.0" — major 0, no open upper bound.
  if (/^0\.\d/.test(r)) {
    return NODE_EOL_TABLE[0] !== undefined ? [0] : [];
  }

  // ^ and ~ always pin to a single major (caret/tilde semantics for major-only
  // or dotted specs: ^4, ^4.0.0, ~16.14.0 all resolve to their major only).
  const caretTilde = r.match(/^[~^]\s*(\d+)/);
  if (caretTilde) {
    const m = parseInt(caretTilde[1], 10);
    return NODE_EOL_TABLE[m] !== undefined ? [m] : [];
  }

  // ">= 0.x" without an explicit upper bound — open lower bound starting at 0.
  // We treat major 0 as the floor but keep the full range open so stateOf
  // returns "floor-eol" (not "all-eol").
  const geZeroDot = r.match(/^>=?\s*0\.\d/);
  if (geZeroDot) {
    const upperMatch = r.match(/<\s*=?\s*(\d+)/);
    if (upperMatch) {
      // Bounded: ">=0.10.0 <1" → only major 0.
      const upperExclusive = upperMatch[0].includes("=")
        ? parseInt(upperMatch[1], 10) + 1
        : parseInt(upperMatch[1], 10);
      const result: number[] = [];
      for (const key of Object.keys(NODE_EOL_TABLE).map(Number).sort((a, b) => a - b)) {
        if (key >= 0 && key < upperExclusive) result.push(key);
      }
      return result;
    }
    // Unbounded: treat as >=0 across the full table.
    return Object.keys(NODE_EOL_TABLE).map(Number).sort((a, b) => a - b);
  }

  // ">= N" / "> N" — open (or bounded) range.
  const lowerMatch = r.match(/^>=?\s*(\d+)/);
  const lowerMajor = lowerMatch ? parseInt(lowerMatch[1], 10) : NaN;

  if (!isNaN(lowerMajor)) {
    const upperMatch = r.match(/<\s*=?\s*(\d+)/);
    const upperExclusive = upperMatch
      ? upperMatch[0].includes("=")
        ? parseInt(upperMatch[1], 10) + 1
        : parseInt(upperMatch[1], 10)
      : Infinity;

    const result: number[] = [];
    for (const key of Object.keys(NODE_EOL_TABLE).map(Number).sort((a, b) => a - b)) {
      if (key >= lowerMajor && key < upperExclusive) result.push(key);
    }
    return result;
  }

  // Pattern: "18.x", "18", "18.14.0" — exact major.
  const exactMatch = r.match(/^(\d+)(?:\..*)?$/);
  if (exactMatch) {
    const m = parseInt(exactMatch[1], 10);
    return NODE_EOL_TABLE[m] !== undefined ? [m] : [];
  }

  return [];
}

/**
 * Classification of a Node engines range on `today`:
 * - "all-eol"   every allowed major is past its EOL date
 * - "floor-eol" the lowest allowed major is past EOL but at least one is still supported
 * - "supported" the lowest allowed major is still supported
 * - "unknown"   no table entry matches any allowed major
 */
export type NodeState = "all-eol" | "floor-eol" | "supported" | "unknown";

export function stateOf(range: string, today: Date): NodeState {
  const majors = majorsFromRange(range);
  if (majors.length === 0) return "unknown";

  const todayMs = today.getTime();

  const withEol = majors.map((m) => ({ m, eol: NODE_EOL_TABLE[m] })).filter((x) => x.eol !== undefined);
  if (withEol.length === 0) return "unknown";

  const allEol = withEol.every((x) => new Date(x.eol!).getTime() < todayMs);
  if (allEol) return "all-eol";

  const lowestMajor = Math.min(...withEol.map((x) => x.m));
  const lowestEol = withEol.find((x) => x.m === lowestMajor)!.eol!;
  const lowestIsEol = new Date(lowestEol).getTime() < todayMs;
  if (lowestIsEol) return "floor-eol";

  return "supported";
}

/**
 * Lowest even-numbered LTS major whose EOL date is after `today`.
 * On 2026-11-29 that is 22.
 */
export function suggestMajor(today: Date): number {
  const todayMs = today.getTime();
  const evens = Object.keys(NODE_EOL_TABLE)
    .map(Number)
    .filter((m) => m % 2 === 0)
    .sort((a, b) => a - b);
  for (const m of evens) {
    const eol = NODE_EOL_TABLE[m];
    if (eol && new Date(eol).getTime() >= todayMs) return m;
  }
  // All known even majors are EOL — return the next even number after the ceiling
  const maxEven = Math.max(...evens);
  return maxEven + 2;
}
