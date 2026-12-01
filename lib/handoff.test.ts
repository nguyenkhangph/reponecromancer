/**
 * Tests for agentBrief() in lib/handoff.ts
 *
 * Fixtures:
 *   crypt-keeper-cli  → all code findings fixed, no unfixed non-callback sites
 *   learnboost--websocket.io → one unfixed code finding (url-parse, lib/server.js:106)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { agentBrief } from "./handoff.js";
import { getSpecimen } from "./specimens.js";
import { risenBundle } from "./risen.js";
import { evidenceLevels } from "./summary.js";
import type { RisenRecord } from "./risen.js";

const req = createRequire(import.meta.url);
const wsioRecord = req("../data/risen/learnboost--websocket.io.json") as RisenRecord;

// ---------------------------------------------------------------------------
// crypt-keeper-cli: all findings fixed → "What still needs you" is the
// "Nothing flagged" fallback.
// ---------------------------------------------------------------------------
describe("agentBrief() — crypt-keeper-cli (all fixed)", () => {
  const bundle = getSpecimen("crypt-keeper-cli")!;

  it("returns a string", () => {
    assert.equal(typeof agentBrief(bundle), "string");
  });

  it("'What still needs you' says 'Nothing flagged…'", () => {
    const brief = agentBrief(bundle);
    assert.match(
      brief,
      /Nothing flagged by the engine\. Still run the checks below\./,
    );
  });

  it("every bullet in 'already done' has a file path (backtick-wrapped)", () => {
    const brief = agentBrief(bundle);
    // Extract the "already done" section
    const doneSection = brief.match(
      /## What is already done[\s\S]*?(?=\n## )/,
    )?.[0] ?? "";
    const bullets = doneSection
      .split("\n")
      .filter((l) => l.startsWith("- "));
    assert.ok(bullets.length > 0, "must have at least one done bullet");
    for (const bullet of bullets) {
      assert.match(
        bullet,
        /`[^`]+`/,
        `bullet missing file path: ${bullet}`,
      );
    }
  });

  it("'How to check' section is present", () => {
    assert.match(agentBrief(bundle), /## How to check/);
  });

  it("contains the target Node major", () => {
    assert.match(agentBrief(bundle), /Target Node \d+/);
  });
});

// ---------------------------------------------------------------------------
// learnboost--websocket.io risen bundle: one unfixed site (lib/server.js:106)
// ---------------------------------------------------------------------------
describe("agentBrief() — learnboost--websocket.io (unfixed site)", () => {
  const bundle = risenBundle(wsioRecord);

  it("'What still needs you' lists the unfixed site", () => {
    const brief = agentBrief(bundle);
    // The one unfixed finding is url-parse at lib/server.js:106
    assert.match(brief, /`lib\/server\.js:106`/);
  });

  it("'What still needs you' includes the finding message", () => {
    const brief = agentBrief(bundle);
    assert.match(brief, /url\.parse\(\) is legacy/);
  });

  it("every bullet in 'already done' has a file path", () => {
    const brief = agentBrief(bundle);
    const doneSection =
      brief.match(/## What is already done[\s\S]*?(?=\n## )/)?.[0] ?? "";
    const bullets = doneSection
      .split("\n")
      .filter((l) => l.startsWith("- "));
    assert.ok(bullets.length > 0, "must have at least one done bullet");
    for (const bullet of bullets) {
      assert.match(
        bullet,
        /`[^`]+`/,
        `bullet missing file path: ${bullet}`,
      );
    }
  });

  it("'How much is proven' lines equal evidenceLevels labels", () => {
    const brief = agentBrief(bundle);
    const levels = evidenceLevels(bundle);
    for (const row of levels) {
      assert.ok(
        brief.includes(row.label) && brief.includes(row.status),
        `missing evidence row: ${row.label} / ${row.status}`,
      );
    }
  });

  it("does not contain the word 'alive' (ownTest is red)", () => {
    // ownTest.ok is false for wsio
    assert.doesNotMatch(agentBrief(bundle), /\balive\b/i);
  });

  it("does not contain the word 'resurrected' (ownTest is red)", () => {
    // The word must not appear anywhere in the final output
    assert.doesNotMatch(agentBrief(bundle), /\bresurrected\b/i);
  });

  it("does not contain the word 'lives' (ownTest is red)", () => {
    assert.doesNotMatch(agentBrief(bundle), /\blives\b/i);
  });
});

// ---------------------------------------------------------------------------
// Cross-check: the "How much is proven" lines must equal evidenceLevels labels
// for the crypt-keeper specimen too (source === "specimen").
// ---------------------------------------------------------------------------
describe("agentBrief() — 'How much is proven' matches evidenceLevels", () => {
  for (const id of ["crypt-keeper-cli", "ghost-todo-api", "bower-zombie-widget"] as const) {
    it(`${id}: each label and status appears in the brief`, () => {
      const bundle = getSpecimen(id)!;
      const brief = agentBrief(bundle);
      const levels = evidenceLevels(bundle);
      for (const row of levels) {
        assert.ok(
          brief.includes(row.label) && brief.includes(row.status),
          `missing evidence row: ${row.label} / ${row.status}`,
        );
      }
    });
  }
});

// ---------------------------------------------------------------------------
// Forbidden words when ownTest is red or not run.
// ---------------------------------------------------------------------------
describe("agentBrief() — forbidden words when proof is insufficient", () => {
  it("specimen (not run): no 'alive', 'resurrected', or 'lives'", () => {
    const bundle = getSpecimen("crypt-keeper-cli")!;
    const brief = agentBrief(bundle);
    assert.doesNotMatch(brief, /\balive\b/i);
    assert.doesNotMatch(brief, /\bresurrected\b/i);
    assert.doesNotMatch(brief, /\blives\b/i);
  });

  it("wsio risen (ownTest red): no 'alive', 'resurrected', or 'lives'", () => {
    const bundle = risenBundle(wsioRecord);
    assert.equal(bundle.ownTest?.ok, false, "fixture must have ownTest.ok=false");
    const brief = agentBrief(bundle);
    assert.doesNotMatch(brief, /\balive\b/i);
    assert.doesNotMatch(brief, /\bresurrected\b/i);
    assert.doesNotMatch(brief, /\blives\b/i);
  });
});
