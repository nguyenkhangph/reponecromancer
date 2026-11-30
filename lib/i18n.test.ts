/**
 * Unit tests for lib/i18n — English string coverage and pinned values.
 *
 * U10 (VI/EN toggle) was dropped 2026-11-30 (global competition, English only).
 * All Vietnamese tests have been removed. Only the pinned EN hero-copy tests
 * (U3/U13 approved spec) remain.
 *
 * Rules checked:
 *  1. STRINGS.en hero strings, steps, and notBox match the approved spec
 *     (requirements.md U3 / U13) exactly — no silent drift.
 *  2. ritualLabels has no "resurrected" key.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { EN } from "./i18n.js";

// ---------------------------------------------------------------------------
// 1. Pinned EN hero strings (U3 / U13 approved spec)
// ---------------------------------------------------------------------------

describe("EN — pinned hero copy (U3/U13)", () => {
  it("heroH1 matches approved spec", () => {
    assert.equal(EN.heroH1, "Old repo won't run on modern Node?");
  });

  it("heroH1Em matches approved spec", () => {
    assert.equal(EN.heroH1Em, "modern Node");
  });

  it("lede matches approved spec", () => {
    assert.equal(
      EN.lede,
      "Paste the link — in a minute you'll see what broke and what we can fix, and we'll say plainly what we haven't verified.",
    );
  });

  it("subLine matches approved spec", () => {
    assert.equal(
      EN.subLine,
      "Read-only: we don't run your code on our servers or push anything to GitHub. Review every change before you download.",
    );
  });

  it("steps[0] matches approved spec", () => {
    assert.equal(EN.steps[0], "Paste a repo link");
  });

  it("steps[1] matches approved spec", () => {
    assert.equal(
      EN.steps[1],
      "See three numbers: what broke · what we fixed · what's left for you, plus how well it's proven",
    );
  });

  it("steps[2] matches approved spec", () => {
    assert.equal(
      EN.steps[2],
      "Download the patch, or hand it to your coding agent",
    );
  });

  it("notBoxHeading matches approved spec", () => {
    assert.equal(EN.notBoxHeading, "This is not:");
  });

  it("notBox[0] matches approved spec", () => {
    assert.equal(EN.notBox[0], "Doesn't run your code on our servers");
  });

  it("notBox[1] matches approved spec", () => {
    assert.equal(EN.notBox[1], "Never pushes to GitHub");
  });

  it("notBox[2] matches approved spec", () => {
    assert.equal(
      EN.notBox[2],
      "Won't promise 'green' — only what we patched and what's proven",
    );
  });

  it("notBox[3] matches approved spec", () => {
    assert.equal(EN.notBox[3], "JavaScript / Node.js only for now");
  });
});

// ---------------------------------------------------------------------------
// 2. ritualLabels must not have a "resurrected" key
// ---------------------------------------------------------------------------

describe("EN — ritualLabels.resurrected is absent", () => {
  it('EN.ritualLabels has no "resurrected" key', () => {
    assert.ok(
      !("resurrected" in EN.ritualLabels),
      "EN.ritualLabels.resurrected must not exist",
    );
  });
});
