/**
 * Property tests for the codemod engine (fast-check).
 *   npm run test:property                 # 300 runs per property
 *   NECRO_PBT_RUNS=1000 npm run test:property
 */
import test from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { applyCodemods, RULES } from "./codemods";
import { parseJs } from "./ast";
import { FIXTURES, fixtureProblems } from "./fixtures";

const RUNS = Number(process.env.NECRO_PBT_RUNS ?? 300);
const run = (path: string, code: string) => applyCodemods(path, code, {});

/** Statements no rule may touch: plain modern JS with random names and values. */
const ident = fc.stringMatching(/^[a-z][a-zA-Z0-9]{0,7}$/).filter((s) => !["var", "let", "new", "if", "do", "in", "of", "for", "try", "case", "else", "this", "void", "with", "enum", "null", "true", "false", "typeof", "delete", "return", "switch", "while", "break", "throw", "catch", "class", "const", "super", "yield", "await", "export", "import", "default", "extends", "finally", "continue", "function", "debugger", "instanceof", "static", "public", "package", "private", "interface", "protected", "implements", "let", "arguments", "eval", "require", "module", "exports"].includes(s));
const literal = fc.oneof(fc.integer({ min: -999, max: 999 }).map(String), fc.stringMatching(/^[a-z ]{0,10}$/).map((s) => JSON.stringify(s)), fc.constantFrom("true", "false", "null", "[]", "{}"));
const inert = fc.oneof(
  fc.tuple(ident, literal).map(([n, v]) => `var ${n}_v = ${v};`),
  fc.tuple(ident, ident).map(([a, b]) => `function ${a}_f(${b}) { return ${b}; }`),
  fc.tuple(ident, literal).map(([n, v]) => `// note ${n} ${v}`),
  fc.tuple(ident, ident).map(([a, b]) => `var ${a}_o = { ${b}: 1, ${a}: [1, 2] };`),
  fc.constant(""),
);
const inertBlock = fc.array(inert, { minLength: 0, maxLength: 6 }).map((ls) => ls.join("\n"));
const ruleIds = Object.keys(RULES);
const fixtureId = fc.constantFrom(...ruleIds);

/** A legacy file: some fixtures interleaved with inert noise, optionally wrapped in an IIFE. */
const legacyFile = fc
  .tuple(fc.array(fc.tuple(inertBlock, fixtureId), { minLength: 1, maxLength: 4 }), inertBlock, fc.boolean())
  .map(([parts, tail, wrap]) => {
    const body = parts.map(([noise, id]) => `${noise}\n${FIXTURES[id].input}`).join("\n") + "\n" + tail + "\n";
    const path = FIXTURES[parts[0][1]].path;
    return { path, code: wrap ? `(function () {\n${body}})();\n` : body, ids: parts.map(([, id]) => id) };
  });

test(`every RULES id has a fixture (${ruleIds.length})`, () => {
  assert.deepEqual(ruleIds.filter((r) => !FIXTURES[r]), []);
});

test(`P1 idempotent: applying the codemods twice equals applying them once (${RUNS} runs)`, () => {
  fc.assert(
    fc.property(legacyFile, ({ path, code }) => {
      const once = run(path, code).code;
      assert.equal(run(path, once).code, once);
    }),
    { numRuns: RUNS },
  );
});

test(`P2 output always parses when the input parses (${RUNS} runs)`, () => {
  fc.assert(
    fc.property(legacyFile, ({ path, code }) => {
      // only judge inputs that are valid scripts to begin with
      let valid = parseJs(code) !== null;
      try {
        new Function(code);
      } catch {
        valid = false;
      }
      fc.pre(valid);
      const out = run(path, code).code;
      assert.ok(parseJs(out), "output must parse");
      assert.doesNotThrow(() => new Function(out.replace(/^#!.*\n/, "")), "output must be valid script syntax");
    }),
    { numRuns: RUNS },
  );
});

test(`P3 never touches code outside a patch: inert files come back byte-identical (${RUNS} runs)`, () => {
  fc.assert(
    fc.property(inertBlock, fc.constantFrom("lib/a.js", "app.js", "src/w.js"), (code, path) => {
      const r = run(path, code);
      assert.equal(r.changed, false);
      assert.equal(r.code, code);
      assert.deepEqual(r.findings, []);
    }),
    { numRuns: RUNS },
  );
});

test(`P3b inert lines between legacy fixtures survive verbatim (${RUNS} runs)`, () => {
  fc.assert(
    fc.property(legacyFile, inertBlock, ({ path, code }, noise) => {
      const marked = noise
        .split("\n")
        .filter((l) => l.trim())
        .map((l, i) => (l.startsWith("//") ? l : `${l} // keep-${i}`));
      const input = `${marked.join("\n")}\n${code}`;
      const out = run(path, input).code;
      for (const line of marked) assert.ok(out.includes(line), `lost inert line: ${line}`);
    }),
    { numRuns: RUNS },
  );
});

test(`P4 each rule still fires on its fixture inside random noise (${RUNS} runs)`, () => {
  fc.assert(
    fc.property(fixtureId, inertBlock, inertBlock, (id, before, after) => {
      const f = FIXTURES[id];
      // keep the fixture's own text intact; noise goes around it
      const out = run(f.path, `${before}\n${f.input}\n${after}\n`);
      const relaxed = { ...f, input: `${before}\n${f.input}\n${after}\n` };
      assert.deepEqual(fixtureProblems(id, relaxed, out), []);
    }),
    { numRuns: RUNS },
  );
});
