import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { normaliseRepoParam } from "./repo-param.js";

describe("normaliseRepoParam", () => {
  it("accepts owner/name", () => {
    assert.equal(normaliseRepoParam("LearnBoost/cluster"), "LearnBoost/cluster");
  });

  it("accepts full github.com URL", () => {
    assert.equal(
      normaliseRepoParam("https://github.com/LearnBoost/websocket.io"),
      "LearnBoost/websocket.io",
    );
  });

  it("strips trailing .git", () => {
    assert.equal(
      normaliseRepoParam("https://github.com/owner/repo.git"),
      "owner/repo",
    );
  });

  it("returns null for empty string", () => {
    assert.equal(normaliseRepoParam(""), null);
  });

  it("returns null for non-string", () => {
    assert.equal(normaliseRepoParam(undefined), null);
    assert.equal(normaliseRepoParam(null), null);
    assert.equal(normaliseRepoParam(42), null);
  });

  it("returns null for garbage", () => {
    assert.equal(normaliseRepoParam("not-a-repo"), null);
    assert.equal(normaliseRepoParam("https://example.com/foo/bar"), null);
    assert.equal(normaliseRepoParam("   "), null);
  });
});
