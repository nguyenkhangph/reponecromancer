import test from "node:test";
import assert from "node:assert/strict";
import { applyCodemods } from "./codemods";
import { resurrect, snapshotRegistry, applyPatches } from "./index";
import { generateTests } from "./testgen";
import { jsonShape } from "./testgen-shape";
import { parseRepoInput } from "./github";

const run = (code: string, path = "app.js") => applyCodemods(path, code, {});

test("new Buffer(string) → Buffer.from, new Buffer(n) → Buffer.alloc", () => {
  const r = run(`var a = new Buffer('x', 'base64'); var b = new Buffer(16); var c = new Buffer(buf.length);`);
  assert.match(r.code, /Buffer\.from\('x', 'base64'\)/);
  assert.match(r.code, /Buffer\.alloc\(16\)/);
  assert.match(r.code, /Buffer\.alloc\(buf\.length\)/);
});

test("util.puts/print are rewritten and the unused util require is dropped", () => {
  const r = run(`var util = require('util');\nutil.puts('a');\nutil.print('b', 'c');\n`);
  assert.equal(r.code, `console.log('a');\nprocess.stdout.write(['b', 'c'].join(''));\n`);
});

test("Express 3 app is lifted to Express 5 idioms", () => {
  const src = `var express = require('express');
var app = express();
app.configure(function () {
  app.use(express.bodyParser());
  app.use(app.router);
});
app.get('/x/:id', function (req, res) { res.send(404, req.param('id')); });
app.del('/x/:id', function (req, res) { res.send(204); });
module.exports = app;
`;
  const r = run(src);
  assert.doesNotMatch(r.code, /configure|bodyParser|app\.router|app\.del\(|req\.param\(/);
  assert.match(r.code, /app\.use\(express\.json\(\)\);\napp\.use\(express\.urlencoded/);
  assert.match(r.code, /res\.status\(404\)\.send\(req\.params\.id \?\? req\.body\?\.id \?\? req\.query\.id\)/);
  assert.match(r.code, /res\.sendStatus\(204\)/);
  assert.match(r.code, /app\.delete\('/);
});

test("left-pad, mkdirp, rimraf collapse into native APIs and their requires vanish", () => {
  const r = run(`var leftPad = require('left-pad');\nvar mkdirp = require('mkdirp');\nvar rimraf = require('rimraf');\nleftPad(1, 3, 0);\nmkdirp.sync(d);\nrimraf.sync(d);\n`);
  assert.doesNotMatch(r.code, /require\('(left-pad|mkdirp|rimraf)'\)/);
  assert.match(r.code, /String\(1\)\.padStart\(3, String\(0 \?\? ' '\)\)/);
  assert.deepEqual([...r.migrated].sort(), ["left-pad", "mkdirp", "rimraf"]);
});

test("moment → dayjs adds the relativeTime plugin only when needed", () => {
  const a = run(`var moment = require('moment');\nmoment(x).fromNow();\n`);
  assert.match(a.code, /require\('dayjs'\);\nmoment\.extend\(require\('dayjs\/plugin\/relativeTime'\)\);/);
  const b = run(`var moment = require('moment');\nmoment().toISOString();\n`);
  assert.doesNotMatch(b.code, /extend/);
});

test("jQuery: .bind with event string → .on, but Function#bind is untouched", () => {
  const r = run(`$(el).bind('click', fn); var g = f.bind(this); $(el).find('a').size();`, "w.js");
  assert.match(r.code, /\$\(el\)\.on\('click', fn\)/);
  assert.match(r.code, /f\.bind\(this\)/);
  assert.match(r.code, /\.find\('a'\)\.length/);
});

test("JSDoc @example lines become characterization tests", () => {
  const files = { "lib/m.js": `/**\n * @example add(1, 2) // => 3\n */\nexports.add = function (a, b) { return a + b; };\n` };
  const t = generateTests(files, { name: "m" });
  const ex = t.find((x) => x.strategy === "jsdoc-example");
  assert.ok(ex);
  assert.equal(ex.cases, 1);
  assert.match(ex.content, /assert\.deepStrictEqual\(add\(1, 2\), 3\)/);
});

test("resurrect() produces a coherent package.json against an offline registry", async () => {
  const registry = snapshotRegistry({ express: { latest: "5.1.0" }, request: { latest: "2.88.2", deprecated: "request has been deprecated" }, dayjs: { latest: "1.11.13" }, moment: { latest: "2.30.1" } });
  const files = {
    "package.json": JSON.stringify({ name: "x", engines: { node: "0.10" }, dependencies: { express: "3.4.8", request: "2.34.0", moment: "2.5.1" } }),
    "index.js": `var request = require('request');\nvar moment = require('moment');\nmodule.exports = function () { return moment().toISOString(); };\n`,
  };
  const r = await resurrect(files, { registry, today: new Date("2026-11-29") });
  const pkg = JSON.parse(applyPatches(files, r)["package.json"]);
  assert.equal(pkg.engines.node, ">=22");
  assert.deepEqual(pkg.dependencies, { dayjs: "^1.11.13", express: "^5.1.0" });
  assert.ok(r.patches.some((p) => p.path === "necro-compat/request.js" && p.kind === "added"));
  assert.ok(r.vitals.pulseAfter > r.vitals.pulseBefore);
});

test("request-promise is flagged as deprecated in the graveyard", async () => {
  const registry = snapshotRegistry({ "request-promise": { latest: "4.2.6", deprecated: "request-promise has been deprecated" } });
  const files = {
    "package.json": JSON.stringify({ name: "x", dependencies: { "request-promise": "^4.2.6" } }),
    "index.js": `var rp = require('request-promise');\nrp('https://example.com').then(console.log);\n`,
  };
  const r = await resurrect(files, { registry, today: new Date("2026-11-29") });
  const rpDep = r.deps.find((d) => d.name === "request-promise")!;
  assert.equal(rpDep.status, "deprecated");
  assert.equal(rpDep.action.type, "remove");
  assert.ok(r.patches.some((p) => p.path === "necro-compat/request.js" && p.kind === "added"));
  assert.ok(r.patches.some((p) => p.path === "necro-compat/request-promise.js" && p.kind === "added"));
  assert.match(r.patches.find((p) => p.path === "index.js")!.after!, /require\('\.\/necro-compat\/request-promise\.js'\)/);
  const pkg = JSON.parse(r.patches.find((p) => p.path === "package.json")!.after!);
  assert.ok(!pkg.dependencies?.["request-promise"], "request-promise must be removed from package.json");
});

test("compat shims keep request (callback) and request-promise (body, rejects non-2xx) semantics", async () => {
  const { mkdtempSync, writeFileSync, mkdirSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { createRequire } = await import("node:module");
  const http = await import("node:http");
  const { REQUEST_SHIM, REQUEST_PROMISE_SHIM } = await import("./shims");
  const dir = mkdtempSync(join(tmpdir(), "necro-shim-"));
  mkdirSync(join(dir, "necro-compat"));
  writeFileSync(join(dir, "necro-compat", "request.js"), REQUEST_SHIM);
  writeFileSync(join(dir, "necro-compat", "request-promise.js"), REQUEST_PROMISE_SHIM);
  const req = createRequire(join(dir, "x.js"));
  const request = req("./necro-compat/request.js");
  const rp = req("./necro-compat/request-promise.js");

  const server = http.createServer((q, s) => {
    if (q.url === "/missing") { s.statusCode = 404; s.end("nope"); return; }
    s.setHeader("content-type", "application/json");
    s.end(JSON.stringify({ ok: true, method: q.method }));
  });
  await new Promise<void>((res) => server.listen(0, "127.0.0.1", () => res()));
  const base = `http://127.0.0.1:${(server.address() as any).port}`;
  try {
    const cb = await new Promise<any>((res, rej) => request({ uri: base + "/x", json: true }, (e: any, r: any, body: any) => (e ? rej(e) : res({ r, body }))));
    assert.equal(cb.r.statusCode, 200);
    assert.deepEqual(cb.body, { ok: true, method: "GET" });

    assert.deepEqual(await rp({ uri: base + "/x", json: true }), { ok: true, method: "GET" });
    assert.deepEqual(await rp.post({ uri: base + "/x", json: true, body: { a: 1 } }), { ok: true, method: "POST" });
    assert.equal((await rp({ uri: base + "/x", resolveWithFullResponse: true })).statusCode, 200);
    await assert.rejects(rp(base + "/missing"), (e: any) => e.name === "StatusCodeError" && e.statusCode === 404);
    assert.equal(await rp({ uri: base + "/missing", simple: false }), "nope");
  } finally {
    server.close();
  }
});

test("request.defaults() merges defaults into every call, stacks, and leaves plain request unchanged", async () => {
  const { mkdtempSync, writeFileSync, mkdirSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { createRequire } = await import("node:module");
  const http = await import("node:http");
  const { REQUEST_SHIM, REQUEST_PROMISE_SHIM } = await import("./shims");
  const dir = mkdtempSync(join(tmpdir(), "necro-shim-defaults-"));
  mkdirSync(join(dir, "necro-compat"));
  writeFileSync(join(dir, "necro-compat", "request.js"), REQUEST_SHIM);
  writeFileSync(join(dir, "necro-compat", "request-promise.js"), REQUEST_PROMISE_SHIM);
  const req = createRequire(join(dir, "x.js"));
  const request = req("./necro-compat/request.js");
  const rp = req("./necro-compat/request-promise.js");
  const server = http.createServer((q, s) => {
    s.setHeader("content-type", "application/json");
    s.end(JSON.stringify({ method: q.method, url: q.url, a: q.headers.a, b: q.headers.b }));
  });
  await new Promise<void>((res) => server.listen(0, "127.0.0.1", () => res()));
  const base = `http://127.0.0.1:${(server.address() as any).port}`;
  const call = (fn: any, ...args: any[]) => new Promise<any>((res, rej) => fn(...args, (e: any, r: any, body: any) => (e ? rej(e) : res({ r, body }))));
  try {
    const d = request.defaults({ headers: { a: "1" } });
    for (const m of ["get", "post", "put", "patch", "head", "delete", "del", "defaults"]) assert.equal(typeof d[m], "function", m);
    // 1. default header is sent
    assert.equal(JSON.parse((await call(d.get, base + "/x")).body).a, "1");
    // 2. per-call headers are added; per-call value wins on conflict
    const added = JSON.parse((await call(d.get, base + "/x", { headers: { b: "2" } })).body);
    assert.deepEqual([added.a, added.b], ["1", "2"]);
    const won = JSON.parse((await call(d.get, base + "/x", { headers: { a: "9" } })).body);
    assert.equal(won.a, "9");
    // callable form with an options object, and the method is kept
    const posted = JSON.parse((await call(d, { uri: base + "/x", method: "POST" })).body);
    assert.deepEqual([posted.method, posted.a], ["POST", "1"]);
    // 3. defaults({ json: true }) parses the body
    const j = await call(request.defaults({ json: true }).get, base + "/x");
    assert.equal(typeof j.body, "object");
    assert.equal(j.body.method, "GET");
    // 4. stacking keeps the first defaults and adds qs; outer overrides inner
    const stacked = d.defaults({ qs: { x: "1" }, json: true });
    const s1 = (await call(stacked.get, base + "/x")).body;
    assert.deepEqual([s1.a, s1.url], ["1", "/x?x=1"]);
    const over = JSON.parse((await call(d.defaults({ headers: { a: "8" } }).get, base + "/x")).body);
    assert.equal(over.a, "8");
    // per-call qs is merged with default qs
    const q = (await call(stacked.get, base + "/x", { qs: { y: "2" } })).body;
    assert.equal(q.url, "/x?x=1&y=2");
    // the defaults object is not mutated and the original request is unaffected
    const plain = JSON.parse((await call(request, base + "/x")).body);
    assert.deepEqual([plain.method, plain.a], ["GET", undefined]);
    // 5. plain request(url, cb) and request.post still work as before
    const plain2 = await call(request, { uri: base + "/y", json: true });
    assert.deepEqual([plain2.r.statusCode, plain2.body.url], [200, "/y"]);
    assert.equal(JSON.parse((await call(request.post, base + "/x")).body).method, "POST");
    // request-promise has the same gap and the same fix
    const rpd = rp.defaults({ headers: { a: "1" }, json: true });
    assert.equal((await rpd.get(base + "/x", { headers: { b: "2" } })).b, "2");
    assert.equal((await rpd(base + "/x")).a, "1");
    assert.equal((await rp({ uri: base + "/x", json: true })).a, undefined);
  } finally {
    server.close();
  }
});
test("jsonShape reduces nested objects, arrays, null, and primitives", () => {
  assert.deepEqual(jsonShape(null), "null");
  assert.deepEqual(jsonShape("hello"), "string");
  assert.deepEqual(jsonShape(42), "number");
  assert.deepEqual(jsonShape(true), "boolean");
  assert.deepEqual(jsonShape([]), []);
  assert.deepEqual(jsonShape([1, 2, 3]), ["number"]);
  assert.deepEqual(jsonShape({ a: 1, b: "x" }), { a: "number", b: "string" });
  assert.deepEqual(jsonShape({ items: [{ id: 1, name: "ghost" }], total: 1 }), { items: [{ id: "number", name: "string" }], total: "number" });
  assert.deepEqual(jsonShape({ nested: { deep: null } }), { nested: { deep: "null" } });
});

test("parseRepoInput accepts urls and owner/repo", () => {
  assert.deepEqual(parseRepoInput("https://github.com/a/b.git"), { owner: "a", repo: "b", ref: undefined });
  assert.deepEqual(parseRepoInput("a/b"), { owner: "a", repo: "b", ref: undefined });
  assert.equal(parseRepoInput("not a repo"), null);
});

test("callback-to-promise: detects fs.readFile with err-param callback", () => {
  const r = run(`var fs = require('fs');\nfs.readFile(p, function (err, data) {});\n`);
  const f = r.findings.find((x) => x.rule === "callback-to-promise");
  assert.ok(f, "should emit a callback-to-promise finding");
  assert.equal(f!.fixed, false);
  assert.match(f!.message, /fs\.readFile\(…, callback\) → await fs\.promises\.readFile\(…\)/);
});

test("callback-to-promise: ignores fs.readFileSync", () => {
  const r = run(`var fs = require('fs');\nfs.readFileSync(p);\n`);
  assert.ok(!r.findings.some((x) => x.rule === "callback-to-promise"), "readFileSync must not trigger the rule");
});

test("callback-to-promise: ignores a non-fs object with readFile method", () => {
  const r = run(`var db = require('some-db');\ndb.readFile(p, function (err, data) {});\n`);
  assert.ok(!r.findings.some((x) => x.rule === "callback-to-promise"), "non-fs binding must not trigger the rule");
});

test("npm: aliases are looked up by their target package", async () => {
  const registry = snapshotRegistry({ typescript: { latest: "5.6.0" } });
  const r = await resurrect({ "package.json": JSON.stringify({ name: "x", devDependencies: { ts2: "npm:typescript@^2.9.2", local: "file:../x" } }) }, { registry, today: new Date("2026-11-29") });
  const ts2 = r.deps.find((d) => d.name === "ts2")!;
  assert.equal(ts2.status, "outdated");
  assert.equal(r.deps.find((d) => d.name === "local")!.status, "unknown");
  const pkg = JSON.parse(r.patches.find((p) => p.path === "package.json")!.after!);
  // outdated but not dead: kept (no codemods for TypeScript's API), alias form preserved
  assert.equal(ts2.action.type, "keep");
  assert.equal(pkg.devDependencies.ts2, "npm:typescript@^2.9.2");
});

test("generated route tests read the body exactly once (golden-master-bugfix R1)", () => {
  const files = {
    "app.js": "var express = require('express');\nvar app = express();\napp.get('/health', function (req, res) { res.json({ ok: true }); });\napp.get('/todos/:id', function (req, res) { res.json({}); });\nmodule.exports = app;\n",
  };
  const t = generateTests(files, { name: "x" }).find((g) => g.strategy === "route-smoke");
  assert.ok(t, "route suite generated");
  const tests = t.content.split(/\n  test\(/).slice(1);
  assert.equal(tests.length, 2);
  for (const body of tests) assert.equal((body.match(/await res\.text\(\)/g) ?? []).length, 1, "one body read per test");
  assert.doesNotMatch(t.content, /res\.clone\(/);
  assert.match(t.content, /goldenMaster\(snapshot, "GET \/health", res, text\)/);
});

test("a binding required twice with var is fully removed (idempotency counterexample from fast-check)", () => {
  const src = "var leftPad = require('left-pad');\nvar a = leftPad(1, 3);\nvar leftPad = require('left-pad');\nvar b = leftPad(2, 3);\n";
  const once = applyCodemods("lib/a.js", src, {}).code;
  assert.doesNotMatch(once, /left-pad/);
  assert.equal(applyCodemods("lib/a.js", once, {}).code, once);
});

test("outdated packages without codemods are kept; known majors (express) are upgraded", async () => {
  const registry = snapshotRegistry({ express: { latest: "5.1.0" }, chalk: { latest: "5.3.0" } });
  const r = await resurrect({ "package.json": JSON.stringify({ name: "x", dependencies: { express: "3.4.8", chalk: "^1.0.0" } }) }, { registry, today: new Date("2026-11-29") });
  const pkg = JSON.parse(r.patches.find((p) => p.path === "package.json")!.after!);
  assert.equal(pkg.dependencies.express, "^5.1.0");
  assert.equal(pkg.dependencies.chalk, "^1.0.0", "an ESM-only major must not be forced on CJS code");
  assert.equal(r.deps.find((d) => d.name === "chalk")!.status, "outdated");
});

test("process-eventemitter: new process.EventEmitter() → new (require('events').EventEmitter)()", async () => {
  const { mkdtempSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { createRequire } = await import("node:module");
  const EventEmitter = (await import("node:events")).default;

  const withParensInput = "module.exports = new process.EventEmitter();\n";
  const r1 = run(withParensInput, "lib/a.js");
  assert.match(r1.code, /new \(require\('events'\)\.EventEmitter\)\(\)/);
  assert.doesNotMatch(r1.code, /new require\('events'\)/);
  // evaluate: result must be a real EventEmitter instance
  const dir = mkdtempSync(join(tmpdir(), "necro-ee-"));
  const file = join(dir, "a.cjs");
  writeFileSync(file, r1.code);
  const val = createRequire(file)(file);
  assert.ok(val instanceof EventEmitter, "new (require('events').EventEmitter)() must yield an EventEmitter instance");

  const noParensInput = "var e = new process.EventEmitter;\n";
  const r2 = run(noParensInput, "lib/a.js");
  assert.match(r2.code, /new \(require\('events'\)\.EventEmitter\)/);
  assert.doesNotMatch(r2.code, /new require\('events'\)/);

  // idempotency: second pass must not change either output
  assert.equal(run(r1.code, "lib/a.js").code, r1.code);
  assert.equal(run(r2.code, "lib/a.js").code, r2.code);
  // no process-eventemitter findings on already-transformed code
  assert.equal(run(r1.code, "lib/a.js").findings.filter((f) => f.rule === "process-eventemitter").length, 0);
  assert.equal(run(r2.code, "lib/a.js").findings.filter((f) => f.rule === "process-eventemitter").length, 0);
});

test("process-eventemitter: non-new uses (inherits, instanceof, plain ref) stay as today", () => {
  const src = "util.inherits(A, process.EventEmitter);\nvar ok = x instanceof process.EventEmitter;\nvar EE = process.EventEmitter;\n";
  const r = run(src, "lib/a.js");
  // all three become require('events').EventEmitter — no wrapping parens needed
  assert.doesNotMatch(r.code, /process\.EventEmitter/);
  assert.doesNotMatch(r.code, /new \(require\('events'\)/);
  assert.match(r.code, /require\('events'\)\.EventEmitter/);
});

test("a dead package that the code still require()s is kept, not swapped (jasmine-tool regression)", async () => {
  const registry = snapshotRegistry({ "coffee-script": { latest: "1.12.7" }, coffeescript: { latest: "2.7.0" }, "body-parser": { latest: "2.2.0" } });
  const files = {
    "package.json": JSON.stringify({ name: "x", dependencies: { "coffee-script": "1.0.1", "body-parser": "1.0.0" } }),
    "lib/a.js": "var coffee = require('coffee-script');\nvar bp = require('body-parser/lib/json');\nmodule.exports = [coffee, bp];\n",
  };
  const r = await resurrect(files, { registry, today: new Date("2026-11-29") });
  const pkg = JSON.parse(r.patches.find((p) => p.path === "package.json")!.after!);
  assert.equal(pkg.dependencies["coffee-script"], "1.0.1");
  assert.equal(pkg.dependencies["body-parser"], "1.0.0");
  assert.equal(pkg.dependencies.coffeescript, undefined);
  assert.equal(r.deps.find((d) => d.name === "coffee-script")!.action.type, "keep");
});

const authorSuiteReg = () => snapshotRegistry({});
const authorSuiteRun = async (files: Record<string, string>) => {
  const r = await resurrect(files, { registry: authorSuiteReg(), today: new Date("2026-11-29") });
  const out = applyPatches(files, r);
  return { out, test: JSON.parse(out["package.json"]).scripts.test as string };
};

test("author suite: plain `node test/*-test.js` + assert is kept and patched", async () => {
  const { out, test: cmd } = await authorSuiteRun({
    "package.json": JSON.stringify({ name: "x", scripts: { test: "node test/*-test.js" } }),
    "lib/a.js": `exports.a = function () { return 1; };\n`,
    "test/a-test.js": `var util = require('util');\nvar assert = require('assert');\nvar a = require('../lib/a');\nassert.equal(a.a(), 1);\nutil.puts('ok');\n`,
  });
  assert.ok(cmd.startsWith("node test/*-test.js && node --test"), cmd);
  assert.ok(!/util\.puts/.test(out["test/a-test.js"]));
});

test("author suite: mocha script with no test files is replaced by the generated command", async () => {
  const { test: cmd } = await authorSuiteRun({
    "package.json": JSON.stringify({ name: "x", scripts: { test: "mocha test" } }),
    "lib/a.js": `exports.a = function () { return 1; };\n`,
  });
  assert.ok(cmd.startsWith("node --test"), cmd);
  assert.ok(!cmd.includes("mocha"));
});

test("author suite: grunt script is replaced even when test files exist", async () => {
  const { test: cmd } = await authorSuiteRun({
    "package.json": JSON.stringify({ name: "x", scripts: { test: "grunt test" } }),
    "lib/a.js": `exports.a = function () { return 1; };\n`,
    "test/x.js": `require('assert').ok(true);\n`,
  });
  assert.ok(cmd.startsWith("node --test"), cmd);
  assert.ok(!cmd.includes("grunt"));
});

test("author suite: describe/it suite is still kept", async () => {
  const { test: cmd } = await authorSuiteRun({
    "package.json": JSON.stringify({ name: "x", scripts: { test: "mocha test" }, devDependencies: { mocha: "1.0.0" } }),
    "lib/a.js": `exports.a = function () { return 1; };\n`,
    "test/a.js": `describe('a', function () { it('works', function () {}); });\n`,
  });
  assert.ok(cmd.startsWith("mocha test && node --test"), cmd);
});
