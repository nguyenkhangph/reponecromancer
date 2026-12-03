import Link from "next/link";
import { Ecg, Footer, TopBar } from "@/components/bits";
import { REPO_URL } from "@/lib/repo";
import { attemptVerdict, isRisen, listAttempts, listRisen, risenSummary } from "@/lib/risen";
import { ownSuiteCaveat } from "@/lib/risen-caveats";

export const metadata = {
  title: "Hall of the Risen — RepoNecromancer",
  description: "Real public GitHub repos resurrected and verified with npm install + tests on Node 22 in GitHub Actions.",
  openGraph: {
    title: "Hall of the Risen — RepoNecromancer",
    description: "Real abandoned repos, pinned to a commit, installed and tested before and after on Node 22 in GitHub Actions. The ones that did not rise are listed too.",
    siteName: "RepoNecromancer",
    type: "website",
  },
};

export default function RisenPage() {
  const risen = listRisen();
  const others = listAttempts().filter((r) => !isRisen(r));
  return (
    <>
      <TopBar />
      <main className="wrap">
        <section className="hero" style={{ paddingBottom: 12 }}>
          <span className="eyebrow">Hall of the Risen</span>
          <h1 style={{ fontSize: "clamp(36px, 6vw, 64px)" }}>
            Real repos. <em>Real receipts.</em>
          </h1>
          <p className="lede">
            Abandoned public repositories, pinned to a commit, resurrected by the engine and then <b>installed and tested on Node 22 in GitHub Actions</b> —
            the legacy tree and the resurrected tree, with the same generated suite. Not a heuristic pulse: every card links to the CI run that produced it.
            &ldquo;Risen&rdquo; means risen under <b>generated</b> tests; each card also shows whether the repo&rsquo;s own original <code>npm test</code> passes.
          </p>
        </section>
        <div style={{ margin: "8px 0 28px" }}>
          <Ecg alive />
        </div>

        {risen.length === 0 ? (
          <div className="callout kiro">
            <div className="skull">⚗</div>
            <div>
              <div className="k">no receipts yet</div>
              <div className="v" style={{ fontSize: 13 }}>Run the “Resurrect real repos” workflow to add one.</div>
            </div>
          </div>
        ) : (
          <div className="specimens">
            {risen.map((r, i) => {
              const s = risenSummary(r);
              return (
                <div key={r.id} className="tag-card" style={{ display: "flex", flexDirection: "column" }}>
                  <div className="no">Risen #{String(i + 1).padStart(3, "0")} · @{r.sha.slice(0, 7)}</div>
                  <h3>
                    {r.owner}/{r.repo}
                  </h3>
                  <div className="era">{r.license ?? "license: see repo"}</div>
                  <p className="epitaph" style={{ minHeight: 0 }}>
                    <span style={{ color: "var(--blood)" }}>☠ </span>
                    {s.cause}
                  </p>
                  <div className="stats">
                    <div className="before">
                      <b>{s.before.install ? `${s.before.pass}/${s.before.total}` : "✗"}</b>
                      {s.before.install ? "tests before" : "install fails"}
                    </div>
                    <div className="arrow">→</div>
                    <div className="after">
                      <b>
                        {s.after.pass}/{s.after.total}
                      </b>
                      tests after
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
                    <Link className="btn btn-ecto btn-sm" href={`/risen/${r.id}`}>
                      Open the lab
                    </Link>
                    {r.ciRunUrl ? (
                      <a className="btn btn-ghost btn-sm" href={r.ciRunUrl} target="_blank" rel="noreferrer">
                        CI run ↗
                      </a>
                    ) : null}
                    <a className="btn btn-ghost btn-sm" href={r.htmlUrl} target="_blank" rel="noreferrer">
                      Source ↗
                    </a>
                  </div>
                  <div className="dod">
                    verified {r.verifiedAt.slice(0, 10)} on {r.node} · pulse {s.pulseBefore}% → {s.pulseAfter}%
                    {(() => {
                      const ownSuiteRose =
                        r.legacyOwnTest?.ok === false &&
                        r.ownTest?.ok === true &&
                        r.ownTest?.original === true;
                      const replaced = r.ownTest != null && r.ownTest.original === false;
                      if (ownSuiteRose) {
                        return (
                          <>
                            {" · "}
                            <span style={{ color: "var(--ecto)", fontWeight: 600 }}>
                              own test suite: red → green (author&rsquo;s tests)
                            </span>
                            {ownSuiteCaveat(r.id) ? <> ({ownSuiteCaveat(r.id)})</> : null}
                          </>
                        );
                      }
                      if (replaced) {
                        return <> · own test suite: not run (replaced by generated tests)</>;
                      }
                      if (r.ownTest) {
                        return <> · own npm test {r.ownTest.ok ? "✓" : "✗"}</>;
                      }
                      return null;
                    })()}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {others.length ? (
          <div className="panel" style={{ marginTop: 28 }}>
            <header>
              <h3>Attempts that did not rise</h3>
              <span className="meta">kept here on purpose — same pipeline, same CI</span>
            </header>
            <div className="scroll-x">
              <table className="grave">
                <thead>
                  <tr>
                    <th>repo</th>
                    <th>legacy</th>
                    <th>resurrected</th>
                    <th>verdict</th>
                    <th>receipt</th>
                  </tr>
                </thead>
                <tbody>
                  {others.map((r) => {
                    const s = risenSummary(r);
                    return (
                      <tr key={r.id}>
                        <td className="pkg">
                          <a href={r.htmlUrl} target="_blank" rel="noreferrer">
                            {r.owner}/{r.repo}
                          </a>
                        </td>
                        <td className="ver">{s.before.install ? `${s.before.pass}/${s.before.total}` : "install ✗"}</td>
                        <td className="ver">{s.after.install ? `${s.after.pass}/${s.after.total}` : "install ✗"}</td>
                        <td className="cause">{attemptVerdict(r)}</td>
                        <td className="cause">{r.ciRunUrl ? <a href={r.ciRunUrl} target="_blank" rel="noreferrer">CI run ↗</a> : "local"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        <section className="block">
          <div className="section-head">
            <h2>How to re-run</h2>
          </div>
          <p style={{ color: "var(--muted)", maxWidth: 760 }}>
            Actions → <b>Resurrect real repos</b> → Run workflow, with a list of <code>owner/name[@ref]</code>. The workflow clones each repo, runs{" "}
            <code>scripts/resurrect-repo.ts</code>, and pushes the receipts to a review branch. Nothing is ever pushed to the original repositories. Source:{" "}
            <a href={`${REPO_URL}/blob/main/.github/workflows/resurrect.yml`} target="_blank" rel="noreferrer">
              resurrect.yml
            </a>
            .
          </p>
        </section>
      </main>
      <Footer />
    </>
  );
}
