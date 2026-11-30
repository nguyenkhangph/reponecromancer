import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { nextStepFor } from "./errors";

describe("nextStepFor", () => {
  it("400 → format hint", () => {
    assert.equal(
      nextStepFor(400),
      "Check the format: paste owner/name or a full github.com URL."
    );
  });

  it("404 → not found hint", () => {
    assert.equal(
      nextStepFor(404),
      "Not found or private — check the spelling, or make the repo public."
    );
  });

  it("422 → no package.json hint", () => {
    assert.equal(
      nextStepFor(422),
      "No package.json at the root — we only raise JavaScript / Node.js projects for now."
    );
  });

  it("429 → rate limit hint", () => {
    assert.equal(
      nextStepFor(429),
      "GitHub rate limit — open a verified specimen or run the CLI."
    );
  });

  it("413 → too large hint", () => {
    assert.equal(
      nextStepFor(413),
      "Too large for the web lab — use the CLI instead."
    );
  });

  it("500 (undocumented) → generic try-again message", () => {
    assert.equal(
      nextStepFor(500),
      "Something went wrong — try again, or open a verified specimen."
    );
  });

  it("503 (undocumented) → same generic message", () => {
    assert.equal(
      nextStepFor(503),
      "Something went wrong — try again, or open a verified specimen."
    );
  });
});
