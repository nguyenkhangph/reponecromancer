import Link from "next/link";
import { redirect } from "next/navigation";
import { Ecg, Footer, TopBar } from "@/components/bits";
import { ExhumeForm } from "@/components/ExhumeForm";
import { SPECIMENS, specimenSummary, getSpecimen } from "@/lib/specimens";
import { RULES } from "@/engine/codemods";
import { HeroSection } from "@/components/HeroSection";
import { reanimationNodes } from "@/lib/reanimation";
import { normaliseRepoParam } from "@/lib/repo-param";

const RULE_COUNT = Object.keys(RULES).length;

const PHASES = [
  { n: "01", t: "Exhume", d: "Read the corpse: package.json, Bower, Grunt, Travis, JSHint, every JS source.", k: "spec: audit-engine" },
  { n: "02", t: "Transplant", d: "Audit each dependency against the live npm registry and a curated graveyard; remove, replace or upgrade.", k: "MCP: npm registry" },
  { n: "03", t: "Suture", d: `${RULE_COUNT} AST codemod rules patch the breaking changes: Express 3→5, Node core removals, jQuery 1→4, dead packages → native APIs.`, k: "spec: migration-plan" },
  { n: "04", t: "Galvanize", d: "Generate node:test regression suites from JSDoc @examples, HTTP routes, module loads and entrypoints.", k: "spec: test-generation" },
  { n: "05", t: "Verify", d: "Install and test both the corpse and the resurrected tree on modern Node. Evidence, not vibes.", k: "hook: verify-specimens" },
];

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ repo?: string }>;
}) {
  const params = await searchParams;
  const repo = normaliseRepoParam(params.repo);
  if (repo) redirect(`/exhume?repo=${encodeURIComponent(repo)}`);

  const cryptBundle = getSpecimen("crypt-keeper-cli");
  const graphNodes = cryptBundle ? reanimationNodes(cryptBundle.report) : [];

  return (
    <>
      <TopBar />
      <main>
        <HeroSection graphNodes={graphNodes} />

        <section className="block" id="specimens">
          <div className="wrap">
            <div className="section-head">
              <h2>The morgue</h2>
              <span className="count">{SPECIMENS.length} <span title="specimen: a bundled legacy repo verified against the engine">specimens</span> · verified on every build</span>
              <p>Synthetic <span title="specimen: a bundled legacy repo verified against the engine">specimens</span> modelled on real 2012–2014 codebases. Each one was installed and tested before and after resurrection — the numbers below are real runs.</p>
            </div>
            <div className="specimens">
              {SPECIMENS.map((s, i) => {
                const sum = specimenSummary(s.id)!;
                return (
                  <Link key={s.id} href={`/lab/${s.id}`} className="tag-card">
                    <div className="no">Specimen #{String(i + 1).padStart(3, "0")}</div>
                    <h3>{s.title}</h3>
                    <div className="era">{s.era}</div>
                    <p className="epitaph">{s.epitaph}</p>
                    <div className="chips">
                      {s.stack.map((c) => (
                        <span key={c} className="chip dead">
                          {c}
                        </span>
                      ))}
                    </div>
                    <div className="stats">
                      <div className="before">
                        <b>{sum.before.install ? `${sum.before.pass}/${sum.before.total}` : "✗"}</b>
                        {sum.before.install ? "tests before" : "install fails"}
                      </div>
                      <div className="arrow">→</div>
                      <div className="after">
                        <b>
                          {sum.after.pass}/{sum.after.total}
                        </b>
                        tests after
                      </div>
                    </div>
                    <div className="dod">
                      † {s.dateOfDeath} · <span title="pulse: 0–100 health score">pulse</span> {sum.pulseBefore}% → {sum.pulseAfter}%
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        <section className="block" id="ritual">
          <div className="wrap">
            <div className="section-head">
              <h2>The ritual</h2>
              <span className="count">five phases</span>
            </div>
            <div className="phases">
              {PHASES.map((p) => (
                <div className="phase" key={p.n}>
                  <div className="n">{p.n}</div>
                  <h4>{p.t}</h4>
                  <p>{p.d}</p>
                  <div className="kiro">{p.k}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="block" id="kiro">
          <div className="wrap">
            <div className="section-head">
              <h2>Built with Kiro</h2>
              <span className="count">see /.kiro in the repo</span>
            </div>
            <div className="kiro-grid">
              <div className="kiro-card">
                <h4>Specs</h4>
                <p>
                  Each engine phase is a spec — EARS requirements, design and tasks in <code>.kiro/specs/*</code>.
                </p>
              </div>
              <div className="kiro-card">
                <h4>Steering</h4>
                <p>
                  Product, tech, structure and the "resurrection lab" UI language in <code>.kiro/steering</code>.
                </p>
              </div>
              <div className="kiro-card">
                <h4>Hooks</h4>
                <p>Saving a <span title="codemod: an automated code edit applied by the engine">codemod</span> re-runs the engine tests; touching a <span title="specimen: a bundled legacy repo verified against the engine">specimen</span> re-verifies it; specs stay in sync with code.</p>
              </div>
              <div className="kiro-card">
                <h4>MCP</h4>
                <p>
                  Fetch + GitHub MCP servers in <code>.kiro/settings/mcp.json</code> let the agent query npm and real legacy repos while building.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
