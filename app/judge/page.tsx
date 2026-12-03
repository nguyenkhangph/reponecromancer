import Link from "next/link";
import { Footer, TopBar } from "@/components/bits";
import { REPO_URL } from "@/lib/repo";
import { JudgeClient } from "@/components/JudgeClient";
import { listRisen } from "@/lib/risen";
import { RULES } from "@/engine/codemods";

export const metadata = {
  title: "For judges — RepoNecromancer",
  description: "A 60-second path through RepoNecromancer, a live idempotency check, and where every Kiro feature lives in the repo.",
  openGraph: {
    title: "For judges — RepoNecromancer",
    description: "Run all 31 codemods twice, 1,000 times, in your browser. Break one and watch the checks catch it. Every Kiro feature, linked to its file.",
    siteName: "RepoNecromancer",
    type: "website",
  },
};

const gh = (path: string) => `${REPO_URL}/blob/main/${path}`;
const commit = (sha: string) => `${REPO_URL}/commit/${sha}`;

const FEATURES: Array<{ surface: string; files: Array<[string, string]>; commits: Array<[string, string]>; note?: string }> = [
  { surface: "Specs (EARS), 8 of 13", files: [[".kiro/specs/", `${REPO_URL}/tree/main/.kiro/specs`]], commits: [["04e9a27", "initial four specs"], ["69c9e01", "Kiro: sabotage-proof"], ["e43d2a0", "Kiro: git-patch-export"], ["05d7244", "Kiro: own-suite-evidence"], ["3a87a40", "Kiro: request-promise via migration-plan"], ["bad1027", "Kiro: test-generation task 8"]] },
  { surface: "Bugfix specs, 5 of 13", files: [[".kiro/specs/golden-master-bugfix/", `${REPO_URL}/tree/main/.kiro/specs/golden-master-bugfix`], [".kiro/specs/node-eol-bugfix/", `${REPO_URL}/tree/main/.kiro/specs/node-eol-bugfix`], [".kiro/specs/new-eventemitter-bugfix/", `${REPO_URL}/tree/main/.kiro/specs/new-eventemitter-bugfix`], [".kiro/specs/request-defaults-bugfix/", `${REPO_URL}/tree/main/.kiro/specs/request-defaults-bugfix`], [".kiro/specs/author-suite-kept-bugfix/", `${REPO_URL}/tree/main/.kiro/specs/author-suite-kept-bugfix`]], commits: [["b1794bb", "the fix"], ["6ec94b6", "spec + guard test"], ["c6438ab", "Kiro: new process.EventEmitter() fix"], ["bd10470", "Kiro: request.defaults() fix"], ["1b2ddd3", "Kiro: keep the author's test command"]] },
  { surface: "Steering (always + fileMatch + manual)", files: [[".kiro/steering/", `${REPO_URL}/tree/main/.kiro/steering`]], commits: [["04e9a27", "product/tech/structure/codemods/lab-ui"], ["2bfcb82", "Kiro migration: #devpost-writeup"]] },
  { surface: "Hooks · PostFileSave", files: [["engine-tests-on-save.json", gh(".kiro/hooks/engine-tests-on-save.json")], ["reverify-specimen.json", gh(".kiro/hooks/reverify-specimen.json")], ["new-codemod-checklist.json", gh(".kiro/hooks/new-codemod-checklist.json")]], commits: [["2bfcb82", "v1 migration in Kiro"], ["40d52db", "Windows path matchers"]], note: "Fire on agent edits only (Kiro 1.0); seen firing in the request-promise session." },
  { surface: "Hooks · Stop (agent + command gate)", files: [["spec-sync.json", gh(".kiro/hooks/spec-sync.json")], ["stop-gate.json", gh(".kiro/hooks/stop-gate.json")]], commits: [["2bfcb82", "spec-sync"], ["6ec94b6", "stop-gate"]] },
  { surface: "Hooks · PreToolUse gate on git push", files: [["pre-push-gate.json", gh(".kiro/hooks/pre-push-gate.json")], ["scripts/pre-push-gate.mjs", gh("scripts/pre-push-gate.mjs")]], commits: [["6ec94b6", "gate + script"]] },
  { surface: "Custom agents", files: [["coroner / surgeon / verifier", `${REPO_URL}/tree/main/.kiro/agents`]], commits: [["6ec94b6", "three agents with hard permissions"]] },
  { surface: "MCP (fetch, github, own necro server)", files: [[".kiro/settings/mcp.json", gh(".kiro/settings/mcp.json")], ["mcp/server.ts", gh("mcp/server.ts")]], commits: [["8bb3a6d", "github MCP token via env"], ["95f09c0", "recorded MCP session"], ["557c3d9", "necro MCP server"]] },
  { surface: "Power (Agent Plugins format)", files: [["powers/reponecromancer/", `${REPO_URL}/tree/main/powers/reponecromancer`]], commits: [["bf2adcf", "Power: necro MCP + resurrect-repo skill"]] },
  { surface: "Property tests", files: [["engine/codemods.property.test.ts", gh("engine/codemods.property.test.ts")]], commits: [["3df969e", "found + fixed a redeclared-require bug"]] },
  { surface: `Mutation check ${Object.keys(RULES).length}/${Object.keys(RULES).length}`, files: [["scripts/mutants.ts", gh("scripts/mutants.ts")], ["docs/mutation-runs/", `${REPO_URL}/tree/main/docs/mutation-runs`]], commits: [["3df969e", "sabotage each rule; suite must go red"]] },
  { surface: "Hall of the Risen", files: [["resurrect.yml", gh(".github/workflows/resurrect.yml")], ["data/risen/", `${REPO_URL}/tree/main/data/risen`]], commits: [["31a372b", "pipeline"]] },
];

export default function JudgePage() {
  const risen = listRisen();
  const firstRisen = risen[0];
  const steps: Array<[string, string, React.ReactNode]> = [
    ["0:00", "Open a specimen", <><Link href="/lab/crypt-keeper-cli">crypt-keeper</Link> — a Node 0.6 CLI that won&apos;t load on Node 22.</>],
    ["0:10", "Diagnose", <>Cause of death, the dependency graveyard, every breaking call site with <code>file:line</code>.</>],
    ["0:20", "Resurrect", <>Press <b>⚡ Resurrect</b> (or skip): exhume → transplant → suture → galvanize → verify.</>],
    ["0:30", "Before / After", <>Test board <b>0/10 → 10/10</b>, split diffs, download the zip with <code>NECROPSY.md</code>.</>],
    ["0:45", "A real repo", firstRisen ? <><Link href={`/risen/${firstRisen.id}`}>{firstRisen.owner}/{firstRisen.repo}</Link> in the <Link href="/risen">Hall of the Risen</Link> — click through to its CI run.</> : <>The <Link href="/risen">Hall of the Risen</Link> — real repos with CI receipts.</>],
    ["0:55", "Run the engine yourself", <>Press the idempotency button below — the engine runs in this tab.</>],
  ];
  return (
    <>
      <TopBar />
      <main className="wrap">
        <section className="hero" style={{ paddingBottom: 20 }}>
          <span className="eyebrow">For judges</span>
          <h1 style={{ fontSize: "clamp(36px, 6vw, 60px)" }}>
            60 seconds, <em>no faith required</em>.
          </h1>
          <p className="lede">Every number on this site comes from a run you can repeat. Here is the shortest path through it, and where each Kiro feature lives.</p>
        </section>

        <div className="panel">
          <header>
            <h3>The 60-second walkthrough</h3>
          </header>
          <ul className="findings">
            {steps.map(([t, title, body]) => (
              <li key={t} style={{ gridTemplateColumns: "56px 1fr" }}>
                <span className="where" style={{ color: "var(--ecto)" }}>{t}</span>
                <div>
                  <div className="msg">{title}</div>
                  <div className="cause">{body}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <JudgeClient />

        <div className="panel">
          <header>
            <h3>Kiro feature → file → commit</h3>
            <span className="meta">click through to the source</span>
          </header>
          <div className="scroll-x">
            <table className="grave">
              <thead>
                <tr>
                  <th>Kiro surface</th>
                  <th>Where</th>
                  <th>Commits</th>
                </tr>
              </thead>
              <tbody>
                {FEATURES.map((f) => (
                  <tr key={f.surface}>
                    <td className="pkg" style={{ whiteSpace: "normal" }}>{f.surface}</td>
                    <td className="cause">
                      {f.files.map(([label, href]) => (
                        <div key={label}>
                          <a href={href} target="_blank" rel="noreferrer">
                            <code>{label}</code>
                          </a>
                        </div>
                      ))}
                      {f.note ? <div className="note">{f.note}</div> : null}
                    </td>
                    <td className="cause">
                      {f.commits.map(([sha, what]) => (
                        <div key={sha + what}>
                          <a href={commit(sha)} target="_blank" rel="noreferrer">
                            <code>{sha}</code>
                          </a>{" "}
                          {what}
                        </div>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel">
          <header>
            <h3>Honest limits</h3>
          </header>
          <ul className="findings">
            {[
              "The three bundled specimens are synthetic (built for the lab). Their before/after runs are real, but they are not abandoned public repos — that is what the Hall of the Risen is for.",
              "Pasting a GitHub URL into the lab runs the engine on Vercel and shows the diagnosis and patches; it does not npm install or run tests there. The pulse on that page is the engine's estimate; only Hall of the Risen entries have CI-verified results.",
              "Generated tests are characterization tests (JSDoc examples, module loads, route smoke + golden-master shapes, boot). They prove behaviour did not break; they are not a full test suite for the repo.",
              "Dependencies that are old but not dead and have no codemods are kept at their declared version and flagged, not upgraded.",
            ].map((t) => (
              <li key={t} style={{ gridTemplateColumns: "22px 1fr" }}>
                <span className="sev info" />
                <div className="cause" style={{ color: "var(--text)" }}>{t}</div>
              </li>
            ))}
          </ul>
        </div>

        <p className="note" style={{ marginBottom: 32 }}>
          Write-ups:{" "}
          <a href={gh("docs/KIRO.md")} target="_blank" rel="noreferrer">docs/KIRO.md</a> ·{" "}
          <a href={gh("EVIDENCE.md")} target="_blank" rel="noreferrer">EVIDENCE.md</a> ·{" "}
          <a href={gh("CLAIMS.md")} target="_blank" rel="noreferrer">CLAIMS.md</a>
        </p>
      </main>
      <Footer />
    </>
  );
}
