/**
 * Tests that load real risen receipts through risenBundle() and verify the
 * ownTest field propagates correctly to evidenceLevels, ritualHeading, and
 * buildScript output.
 *
 * These are the FAILING tests — written first per the review instructions.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { risenBundle } from "./risen.js";
import { evidenceLevels } from "./summary.js";
import { ritualHeading, buildScriptLines } from "./lab-logic.js";
import type { RisenRecord } from "./risen.js";
import { getSpecimen } from "./specimens.js";

const req = createRequire(import.meta.url);

const wsio = req("../data/risen/learnboost--websocket.io.json") as RisenRecord;
const chatIo = req("../data/risen/danielbaulig--chat.io.json") as RisenRecord;

describe("risenBundle() ownTest pass-through", () => {
  it("learnboost--websocket.io: receipt has ownTest.ok === false", () => {
    assert.equal(wsio.ownTest?.ok, false, "fixture must have ownTest.ok=false");
  });

  it("danielbaulig--chat.io: receipt has ownTest.ok === false", () => {
    assert.equal(chatIo.ownTest?.ok, false, "fixture must have ownTest.ok=false");
  });

  it("learnboost--websocket.io: risenBundle() exposes ownTest field", () => {
    const bundle = risenBundle(wsio);
    assert.ok(
      "ownTest" in bundle,
      "risenBundle() must set ownTest on the LabBundle",
    );
  });

  it("danielbaulig--chat.io: risenBundle() exposes ownTest field", () => {
    const bundle = risenBundle(chatIo);
    assert.ok(
      "ownTest" in bundle,
      "risenBundle() must set ownTest on the LabBundle",
    );
  });

  it("learnboost--websocket.io: ownTest.ok is false on the bundle", () => {
    const bundle = risenBundle(wsio);
    assert.equal((bundle as any).ownTest?.ok, false);
  });

  it("danielbaulig--chat.io: ownTest.ok is false on the bundle", () => {
    const bundle = risenBundle(chatIo);
    assert.equal((bundle as any).ownTest?.ok, false);
  });
});

describe("evidenceLevels() on real risen receipts with ownTest.ok=false", () => {
  it("learnboost--websocket.io: row 2 status is 'still red'", () => {
    const bundle = risenBundle(wsio);
    const [, , row2] = evidenceLevels(bundle);
    assert.equal(row2.status, "still red");
  });

  it("learnboost--websocket.io: row 2 colour is red", () => {
    const bundle = risenBundle(wsio);
    const [, , row2] = evidenceLevels(bundle);
    assert.equal(row2.colour, "red");
  });

  it("danielbaulig--chat.io: row 2 status is 'still red'", () => {
    const bundle = risenBundle(chatIo);
    const [, , row2] = evidenceLevels(bundle);
    assert.equal(row2.status, "still red");
  });

  it("danielbaulig--chat.io: row 2 colour is red", () => {
    const bundle = risenBundle(chatIo);
    const [, , row2] = evidenceLevels(bundle);
    assert.equal(row2.colour, "red");
  });
});

describe("ritualHeading() on real risen receipts with ownTest.ok=false", () => {
  it("learnboost--websocket.io: heading says risen under generated tests", () => {
    const bundle = risenBundle(wsio);
    const { text } = ritualHeading(bundle);
    assert.equal(
      text,
      "Risen under generated tests — its own tests are still red.",
    );
  });

  it("danielbaulig--chat.io: heading says risen under generated tests", () => {
    const bundle = risenBundle(chatIo);
    const { text } = ritualHeading(bundle);
    assert.equal(
      text,
      "Risen under generated tests — its own tests are still red.",
    );
  });
});

describe("buildScriptLines() on real risen receipts with ownTest.ok=false", () => {
  function flatText(bundle: ReturnType<typeof risenBundle>): string {
    return buildScriptLines(bundle)
      .flat()
      .map((l) => l.text)
      .join("\n");
  }

  // The final status line and bracket labels must not declare full resurrection.
  // Patch reasons in the data (e.g. "Pins the resurrected runtime") may use the
  // word "resurrected" as a noun — only the success declaration is prohibited.

  it("learnboost--websocket.io: output does not contain 'ALIVE'", () => {
    assert.doesNotMatch(flatText(risenBundle(wsio)), /ALIVE/i);
  });

  it("learnboost--websocket.io: output does not contain 'lives'", () => {
    assert.doesNotMatch(flatText(risenBundle(wsio)), /\blives\b/i);
  });

  it("learnboost--websocket.io: final status line does not say 'Resurrected.'", () => {
    // The last non-empty line must not be the full-resurrection declaration.
    const lines = buildScriptLines(risenBundle(wsio)).flat().map((l) => l.text);
    const last = lines.filter((t) => t.trim()).at(-1) ?? "";
    assert.doesNotMatch(last, /Resurrected\./);
  });

  it("learnboost--websocket.io: bracket label says 'risen under generated tests'", () => {
    assert.match(flatText(risenBundle(wsio)), /\[risen under generated tests\]/);
  });

  it("learnboost--websocket.io: output contains 'risen under generated tests — own tests still red'", () => {
    assert.match(flatText(risenBundle(wsio)), /risen under generated tests.*own tests still red/i);
  });

  it("danielbaulig--chat.io: output does not contain 'ALIVE'", () => {
    assert.doesNotMatch(flatText(risenBundle(chatIo)), /ALIVE/i);
  });

  it("danielbaulig--chat.io: output does not contain 'lives'", () => {
    assert.doesNotMatch(flatText(risenBundle(chatIo)), /\blives\b/i);
  });

  it("danielbaulig--chat.io: final status line does not say 'Resurrected.'", () => {
    const lines = buildScriptLines(risenBundle(chatIo)).flat().map((l) => l.text);
    const last = lines.filter((t) => t.trim()).at(-1) ?? "";
    assert.doesNotMatch(last, /Resurrected\./);
  });

  it("danielbaulig--chat.io: bracket label says 'risen under generated tests'", () => {
    assert.match(flatText(risenBundle(chatIo)), /\[risen under generated tests\]/);
  });

  it("danielbaulig--chat.io: output contains 'risen under generated tests — own tests still red'", () => {
    assert.match(flatText(risenBundle(chatIo)), /risen under generated tests.*own tests still red/i);
  });
});

describe("synthetic specimens never claim 'alive'", () => {
  for (const id of ["crypt-keeper-cli", "ghost-todo-api", "bower-zombie-widget"]) {
    it(`${id}: ritual heading and script say risen under generated tests`, () => {
      const b = getSpecimen(id)!;
      assert.match(ritualHeading(b).text, /^Risen under generated tests/);
      const out = buildScriptLines(b).flat().map((l) => l.text).join("\n");
      assert.doesNotMatch(out, /ALIVE|lives/);
      assert.match(out, /risen under generated tests — synthetic specimen, own tests not run/);
    });
  }
});
