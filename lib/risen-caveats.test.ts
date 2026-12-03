import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getRisen, risenBundle } from "./risen";
import { evidenceLevels } from "./summary";
import { OWN_SUITE_CAVEATS } from "./risen-caveats";

test("every caveat points at a real risen receipt", () => {
  for (const id of Object.keys(OWN_SUITE_CAVEATS)) assert.ok(getRisen(id), `no receipt ${id}`);
});

test("eyes.js and spyglass say 'no assertions' next to red → green; jackpot does not", () => {
  for (const id of ["cloudhead--eyes.js", "gmalysa--spyglass"]) {
    const b = risenBundle(getRisen(id)!);
    const row = evidenceLevels(b)[2];
    assert.match(row.status, /red → green/);
    assert.match(row.status, /no assertions/);
    assert.ok(b.notes?.some((n) => /no assertions/.test(n)));
  }
  const jack = evidenceLevels(risenBundle(getRisen("3rd-eden--jackpot")!))[2];
  assert.doesNotMatch(jack.status, /no assertions/);
});

test("README says the same thing about both repos", () => {
  const readme = readFileSync("README.md", "utf8");
  assert.match(readme, /eyes\.js[\s\S]{0,400}no assertions/);
  assert.match(readme, /spyglass[\s\S]{0,400}no assertions/);
});
