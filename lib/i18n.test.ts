/**
 * Unit tests for lib/i18n — string coverage and correctness invariants.
 *
 * Rules checked:
 *  1. Every key present in STRINGS.en exists in STRINGS.vi with a non-empty value.
 *  2. No Vietnamese status/label string (evidenceLabels + ritualLabels) contains
 *     the English words "alive", "lives" or "resurrected" — those are the
 *     risen/github status strings that must be translated, not left in English.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

// Import the compiled JS (tsx resolves .tsx → .js for node:test)
import { STRINGS } from "./i18n.js";
import type { Strings } from "./i18n.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Walk an object recursively and collect every leaf string value. */
function leafStrings(obj: unknown, path = ""): Array<{ path: string; value: string }> {
  if (typeof obj === "string") return [{ path, value: obj }];
  if (Array.isArray(obj)) {
    return obj.flatMap((v, i) => leafStrings(v, `${path}[${i}]`));
  }
  if (obj !== null && typeof obj === "object") {
    return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
      leafStrings(v, path ? `${path}.${k}` : k),
    );
  }
  return [];
}

/** Same recursive structure walk, but returns leaf key paths from the en locale. */
function leafKeys(obj: unknown, path = ""): string[] {
  if (typeof obj === "string") return [path];
  if (Array.isArray(obj)) return obj.flatMap((v, i) => leafKeys(v, `${path}[${i}]`));
  if (obj !== null && typeof obj === "object") {
    return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
      leafKeys(v, path ? `${path}.${k}` : k),
    );
  }
  return [];
}

/** Retrieve a value at a dot-bracket path like "evidenceLabels.ownRed" or "steps[0]". */
function getAtPath(obj: unknown, path: string): unknown {
  // Split on "." or "[n]" separators
  const segments = path.replace(/\[(\d+)\]/g, ".$1").split(".").filter(Boolean);
  let cur: unknown = obj;
  for (const seg of segments) {
    if (cur === null || cur === undefined) return undefined;
    cur = (cur as Record<string, unknown>)[seg];
  }
  return cur;
}

// ---------------------------------------------------------------------------
// 1. Key coverage: every en key exists in vi with a non-empty value
// ---------------------------------------------------------------------------

describe("STRINGS vi — key coverage", () => {
  const enKeys = leafKeys(STRINGS.en as unknown);

  for (const key of enKeys) {
    it(`vi["${key}"] is non-empty`, () => {
      const value = getAtPath(STRINGS.vi as unknown, key);
      assert.ok(
        typeof value === "string" && value.trim().length > 0,
        `STRINGS.vi.${key} is missing or empty`,
      );
    });
  }
});

// ---------------------------------------------------------------------------
// 2. Vietnamese status/label strings must not contain English risen words
// ---------------------------------------------------------------------------

const BANNED_IN_VI = ["alive", "lives", "resurrected"] as const;

describe("STRINGS vi — no banned English words in status strings", () => {
  // Check evidenceLabels and ritualLabels — these are the risen/github status strings.
  const statusSection: unknown = {
    evidenceLabels: (STRINGS.vi as Strings).evidenceLabels,
    ritualLabels: (STRINGS.vi as Strings).ritualLabels,
  };

  for (const { path, value } of leafStrings(statusSection)) {
    for (const word of BANNED_IN_VI) {
      it(`vi.${path} does not contain "${word}"`, () => {
        assert.doesNotMatch(
          value.toLowerCase(),
          new RegExp(`\\b${word}\\b`),
          `vi.${path} contains English word "${word}": "${value}"`,
        );
      });
    }
  }
});
