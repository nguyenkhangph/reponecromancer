/**
 * Unit tests for lib/i18n — string coverage, correctness invariants, and
 * pinned values for every string touched by the U3/U13 hero-copy spec.
 *
 * Rules checked:
 *  1. Every key present in STRINGS.en exists in STRINGS.vi with a non-empty value.
 *  2. No Vietnamese status/label string (evidenceLabels + ritualLabels) contains
 *     the English words "alive", "lives" or "resurrected" — those are the
 *     risen/github status strings that must be translated, not left in English.
 *  3. STRINGS.en hero strings, steps, and notBox match the approved spec
 *     (requirements.md U3 / U13) exactly — no silent drift.
 *  4. STRINGS.vi hero strings, steps, notBox, summaryLabels, ritualLabels,
 *     and evidenceLabels.ownRed match the approved Vietnamese copy exactly.
 *  5. ritualLabels has no "resurrected" key in either locale.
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

// ---------------------------------------------------------------------------
// 3. Pinned EN hero strings (U3 / U13 approved spec)
// ---------------------------------------------------------------------------

describe("STRINGS en — pinned hero copy (U3/U13)", () => {
  it("heroH1 matches approved spec", () => {
    assert.equal(STRINGS.en.heroH1, "Old repo won't run on modern Node?");
  });

  it("heroH1Em matches approved spec", () => {
    assert.equal(STRINGS.en.heroH1Em, "modern Node");
  });

  it("lede matches approved spec", () => {
    assert.equal(
      STRINGS.en.lede,
      "Paste the link — in a minute you'll see what broke and what we can fix, and we'll say plainly what we haven't verified.",
    );
  });

  it("subLine matches approved spec", () => {
    assert.equal(
      STRINGS.en.subLine,
      "Read-only: we don't run your code on our servers or push anything to GitHub. Review every change before you download.",
    );
  });

  it("steps[0] matches approved spec", () => {
    assert.equal(STRINGS.en.steps[0], "Paste a repo link");
  });

  it("steps[1] matches approved spec", () => {
    assert.equal(
      STRINGS.en.steps[1],
      "See three numbers: what broke · what we fixed · what's left for you, plus how well it's proven",
    );
  });

  it("steps[2] matches approved spec", () => {
    assert.equal(
      STRINGS.en.steps[2],
      "Download the patch, or hand it to your coding agent",
    );
  });

  it("notBoxHeading matches approved spec", () => {
    assert.equal(STRINGS.en.notBoxHeading, "This is not:");
  });

  it("notBox[0] matches approved spec", () => {
    assert.equal(STRINGS.en.notBox[0], "Doesn't run your code on our servers");
  });

  it("notBox[1] matches approved spec", () => {
    assert.equal(STRINGS.en.notBox[1], "Never pushes to GitHub");
  });

  it("notBox[2] matches approved spec", () => {
    assert.equal(
      STRINGS.en.notBox[2],
      "Won't promise 'green' — only what we patched and what's proven",
    );
  });

  it("notBox[3] matches approved spec", () => {
    assert.equal(STRINGS.en.notBox[3], "JavaScript / Node.js only for now");
  });
});

// ---------------------------------------------------------------------------
// 4. Pinned VI strings (approved Vietnamese copy)
// ---------------------------------------------------------------------------

describe("STRINGS vi — pinned hero copy", () => {
  it("heroH1 matches approved Vietnamese copy", () => {
    assert.equal(STRINGS.vi.heroH1, "Repo cũ không chạy nổi trên Node mới?");
  });

  it("heroH1Em matches approved Vietnamese copy", () => {
    assert.equal(STRINGS.vi.heroH1Em, "Node mới");
  });

  it("lede matches approved Vietnamese copy", () => {
    assert.equal(
      STRINGS.vi.lede,
      "Dán link — một phút là biết hỏng chỗ nào và sửa được gì. Chỗ nào chưa kiểm chứng, chúng tôi nói thẳng.",
    );
  });

  it("subLine matches approved Vietnamese copy", () => {
    assert.equal(
      STRINGS.vi.subLine,
      "Chỉ đọc: không chạy code của bạn trên máy chủ, không tự đẩy gì lên GitHub. Xem từng thay đổi trước khi tải.",
    );
  });

  it("steps[0] matches approved Vietnamese copy", () => {
    assert.equal(STRINGS.vi.steps[0], "Dán link repo");
  });

  it("steps[1] matches approved Vietnamese copy", () => {
    assert.equal(
      STRINGS.vi.steps[1],
      "Xem 3 con số: hỏng gì · đã sửa gì · còn lại cho bạn, kèm mức độ đã chứng minh",
    );
  });

  it("steps[2] matches approved Vietnamese copy", () => {
    assert.equal(
      STRINGS.vi.steps[2],
      "Tải bản vá, hoặc đưa cho trợ lý code của bạn",
    );
  });

  it("notBoxHeading matches approved Vietnamese copy", () => {
    assert.equal(STRINGS.vi.notBoxHeading, "Đây không phải là:");
  });

  it("notBox[0] matches approved Vietnamese copy", () => {
    assert.equal(STRINGS.vi.notBox[0], "Không chạy code của bạn trên máy chủ");
  });

  it("notBox[1] matches approved Vietnamese copy", () => {
    assert.equal(STRINGS.vi.notBox[1], "Không bao giờ tự push lên GitHub");
  });

  it("notBox[2] matches approved Vietnamese copy", () => {
    assert.equal(
      STRINGS.vi.notBox[2],
      "Không hứa \"xanh\" — chỉ nói đã vá gì và chứng minh được gì",
    );
  });

  it("notBox[3] matches approved Vietnamese copy", () => {
    assert.equal(STRINGS.vi.notBox[3], "Hiện chỉ hỗ trợ JavaScript / Node.js");
  });
});

describe("STRINGS vi — pinned summaryLabels, ritualLabels, evidenceLabels", () => {
  it("summaryLabels.broken matches approved Vietnamese copy", () => {
    assert.equal(STRINGS.vi.summaryLabels.broken, "hỏng");
  });

  it("summaryLabels.fixed matches approved Vietnamese copy", () => {
    assert.equal(STRINGS.vi.summaryLabels.fixed, "đã sửa");
  });

  it("summaryLabels.needYou matches approved Vietnamese copy", () => {
    assert.equal(STRINGS.vi.summaryLabels.needYou, "cần bạn");
  });

  it("ritualLabels.risenOwnRed matches approved Vietnamese copy", () => {
    assert.equal(
      STRINGS.vi.ritualLabels.risenOwnRed,
      "Chỉ sống lại dưới bộ test tự sinh — test gốc của repo vẫn đỏ.",
    );
  });

  it("evidenceLabels.ownRed matches approved Vietnamese copy", () => {
    assert.equal(STRINGS.vi.evidenceLabels.ownRed, "vẫn đỏ");
  });
});

// ---------------------------------------------------------------------------
// 5. ritualLabels must not have a "resurrected" key in either locale
// ---------------------------------------------------------------------------

describe("STRINGS — ritualLabels.resurrected is absent", () => {
  it('STRINGS.en.ritualLabels has no "resurrected" key', () => {
    assert.ok(
      !("resurrected" in STRINGS.en.ritualLabels),
      "STRINGS.en.ritualLabels.resurrected must not exist",
    );
  });

  it('STRINGS.vi.ritualLabels has no "resurrected" key', () => {
    assert.ok(
      !("resurrected" in STRINGS.vi.ritualLabels),
      "STRINGS.vi.ritualLabels.resurrected must not exist",
    );
  });
});
