/**
 * Smoke test for necro-mcp: start the server over stdio, list its tools, and
 * call each one against a bundled specimen.   npm run test:mcp
 */
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const ROOT = resolve(import.meta.dirname, "..");
const SPECIMEN = join(ROOT, "presets", "crypt-keeper-cli");

test("necro-mcp exposes three tools and resurrects a specimen", async () => {
  const transport = new StdioClientTransport({ command: process.execPath, args: ["--import", "tsx", join(ROOT, "mcp", "server.ts")], cwd: ROOT });
  const client = new Client({ name: "smoke", version: "0.0.0" });
  await client.connect(transport);
  try {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((t) => t.name).sort(), ["apply_suture_and_verify", "exhume_repo", "plan_transplant"]);

    const ex = await client.callTool({ name: "exhume_repo", arguments: { target: SPECIMEN } });
    const exText = (ex.content as Array<{ text: string }>)[0].text;
    assert.match(exText, /global-alias/);
    assert.match(exText, /left-pad@1\.1\.3 \[deprecated\] → remove/);

    const plan = await client.callTool({ name: "plan_transplant", arguments: { target: SPECIMEN } });
    assert.match((plan.content as Array<{ text: string }>)[0].text, /Suture breaking changes/);

    const out = join(mkdtempSync(join(tmpdir(), "necro-mcp-")), "risen");
    const res = await client.callTool({ name: "apply_suture_and_verify", arguments: { target: SPECIMEN, out } });
    assert.match((res.content as Array<{ text: string }>)[0].text, /resurrected tree written to/);
    assert.ok(existsSync(join(out, "NECROPSY.md")));
    assert.match(readFileSync(join(out, "lib", "crypt.js"), "utf8"), /globalThis\.CRYPT_VERSION/);
  } finally {
    await client.close();
  }
});

test("the Power's bundled server starts from the Power folder (as Kiro launches it)", async () => {
  const powerRoot = join(ROOT, "powers", "reponecromancer");
  const cfg = JSON.parse(readFileSync(join(powerRoot, "mcp.json"), "utf8")).mcpServers.necro;
  const transport = new StdioClientTransport({ command: process.execPath, args: cfg.args, cwd: powerRoot });
  const client = new Client({ name: "power-smoke", version: "0.0.0" });
  await client.connect(transport);
  try {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((t) => t.name).sort(), ["apply_suture_and_verify", "exhume_repo", "plan_transplant"]);
    const ex = await client.callTool({ name: "exhume_repo", arguments: { target: SPECIMEN } });
    assert.ok(!ex.isError, JSON.stringify(ex.content));
    assert.match((ex.content as Array<{ text: string }>)[0].text, /global-alias/);
  } finally {
    await client.close();
  }
});
