"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { zipSync, strToU8 } from "fflate";
import { applyPatches } from "@/engine/apply";
import { renderNecropsy } from "@/engine/report";
import type { DepFinding, FilePatch, RunResult, Severity } from "@/engine/types";
import type { LabBundle } from "@/lib/specimens";
import { DiffView } from "./DiffView";
import { Ecg } from "./bits";
import { PulseRing } from "./PulseRing";
import { summarize, evidenceLevels } from "@/lib/summary";
import type { EvidenceLevels } from "@/lib/summary";
import { isOwnTestRed, buildScriptLines } from "@/lib/lab-logic";
import type { Line } from "@/lib/lab-logic";
import { useStrings } from "@/lib/i18n";
import { byFile } from "@/lib/by-file";
import { causeOfDeath } from "@/lib/cause";
import { agentBrief } from "@/lib/handoff";
import { gitPatch } from "@/lib/git-patch";
import { runtimeVerdict } from "@/lib/runtime-verdict";
import type { RuntimeVerdict } from "@/lib/runtime-verdict";

type Stage = "diagnose" | "ritual" | "compare";

const PHASES = [
  { id: "exhume", label: "Exhume the corpse" },
  { id: "transplant", label: "Transplant dependencies" },
  { id: "suture", label: "Suture breaking changes" },
  { id: "galvanize", label: "Galvanize regression tests" },
  { id: "verify", label: "Verify the pulse" },
] as const;

const SEV_LABEL: Record<Severity, string> = { fatal: "fatal", critical: "critical", warning: "warning", info: "info" };

/** 14 px inline SVG icons for dependency status pills. */
function DepStatusIcon({ status }: { status: DepFinding["status"] }) {
  const size = 14;
  const common = { width: size, height: size, viewBox: "0 0 14 14", "aria-hidden": true as const, style: { display: "inline-block", verticalAlign: "middle", marginRight: 4, flexShrink: 0 } };
  if (status === "dead") {
    // Tombstone: rounded rect body + arched top
    return (
      <svg {...common}>
        <rect x="3" y="5" width="8" height="7" rx="1" fill="var(--blood)" opacity="0.9" />
        <path d="M3 7 Q3 2 7 2 Q11 2 11 7" fill="var(--blood)" opacity="0.9" />
        <line x1="7" y1="7" x2="7" y2="10" stroke="var(--bg)" strokeWidth="1.2" />
        <line x1="5.5" y1="8.2" x2="8.5" y2="8.2" stroke="var(--bg)" strokeWidth="1.2" />
      </svg>
    );
  }
  if (status === "deprecated") {
    // Cracked tombstone: same shape + a crack line
    return (
      <svg {...common}>
        <rect x="3" y="5" width="8" height="7" rx="1" fill="var(--amber)" opacity="0.9" />
        <path d="M3 7 Q3 2 7 2 Q11 2 11 7" fill="var(--amber)" opacity="0.9" />
        <polyline points="6,3.5 7.5,6 6.5,8 8,11" fill="none" stroke="var(--bg)" strokeWidth="1.1" strokeLinejoin="round" />
      </svg>
    );
  }
  if (status === "fossil") {
    // Bone: two circles at ends, a bar in the middle
    return (
      <svg {...common}>
        <circle cx="2.8" cy="3.2" r="2" fill="var(--amber)" opacity="0.85" />
        <circle cx="11.2" cy="3.2" r="2" fill="var(--amber)" opacity="0.85" />
        <circle cx="2.8" cy="10.8" r="2" fill="var(--amber)" opacity="0.85" />
        <circle cx="11.2" cy="10.8" r="2" fill="var(--amber)" opacity="0.85" />
        <rect x="3.5" y="2" width="7" height="2.4" rx="1" fill="var(--amber)" opacity="0.85" />
        <rect x="3.5" y="9.6" width="7" height="2.4" rx="1" fill="var(--amber)" opacity="0.85" />
        <rect x="5.5" y="4" width="3" height="6" rx="0.5" fill="var(--amber)" opacity="0.85" />
      </svg>
    );
  }
  // unknown → no icon (we could not check it, so we don't paint it healthy)
  if (status === "unknown") return null;
  // alive / healthy / outdated → small green heart  
  return (
    <svg {...common}>
      <path d="M7 11.5 C7 11.5 1.5 7.5 1.5 4.5 C1.5 2.8 2.8 1.5 4.5 1.5 C5.5 1.5 6.4 2 7 2.8 C7.6 2 8.5 1.5 9.5 1.5 C11.2 1.5 12.5 2.8 12.5 4.5 C12.5 7.5 7 11.5 7 11.5Z" fill="var(--ecto)" opacity="0.9" />
    </svg>
  );
}

const BY_FILE_MAX_ROWS = 6;

function ByFileChart({ breakingCode }: { breakingCode: import("@/engine/types").CodeFinding[] }) {
  const rows = byFile(breakingCode);
  if (rows.length === 0) return null;
  const max = rows[0].total;
  const visible = rows.slice(0, BY_FILE_MAX_ROWS);
  const overflow = rows.length - BY_FILE_MAX_ROWS;
  return (
    <div style={{ padding: "12px 18px 4px", borderBottom: "1px solid var(--line)" }}>
      {visible.map((r) => {
        // Bar length = how many sites the file has (relative to the busiest file);
        // inside the bar, green = fixed and red = still needs you. No grey track, so a
        // fully fixed file never looks half done.
        const lenPct = max > 0 ? (r.total / max) * 100 : 0;
        const fixedPct = r.total > 0 ? (r.fixed / r.total) * 100 : 0;
        const unfixedPct = r.total > 0 ? ((r.total - r.fixed) / r.total) * 100 : 0;
        return (
          <div key={r.file} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5, minWidth: 0 }}>
            <span
              title={r.file}
              style={{
                fontFamily: "var(--mono)",
                fontSize: 11,
                color: "var(--muted)",
                width: 180,
                flexShrink: 0,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                direction: "rtl",
                textAlign: "left",
              }}
            >
              {r.file}
            </span>
            <div style={{ flex: 1, minWidth: 40 }}>
              <div style={{ width: `${lenPct}%`, minWidth: 6, display: "flex", height: 8, borderRadius: 3, overflow: "hidden" }}>
                {fixedPct > 0 && (
                  <div style={{ width: `${fixedPct}%`, background: "var(--ecto)", opacity: 0.8 }} />
                )}
                {unfixedPct > 0 && (
                  <div style={{ width: `${unfixedPct}%`, background: "var(--blood)", opacity: 0.7 }} />
                )}
              </div>
            </div>
            <span style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--muted)", whiteSpace: "nowrap", flexShrink: 0 }}>
              {r.fixed}/{r.total} fixed
            </span>
          </div>
        );
      })}
      {overflow > 0 && (
        <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--faint)", paddingBottom: 4 }}>
          +{overflow} more {overflow === 1 ? "file" : "files"}
        </div>
      )}
    </div>
  );
}

function fmtAction(d: DepFinding) {
  const a = d.action;
  if (a.type === "remove") return "remove";
  if (a.type === "replace") return `→ ${a.to}@${a.range}`;
  if (a.type === "upgrade") return `→ ${a.range}`;
  return "keep";
}

function runSummary(r: RunResult) {
  return `${r.tests.pass}/${r.tests.pass + r.tests.fail}`;
}

function CopyLink({ label = "Share this autopsy" }: { label?: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
    } catch {
      // clipboard not available (e.g. non-secure context) — do nothing, never alert
      return;
    }
    setCopied(true);
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2000);
  }, []);

  useEffect(() => () => { if (timer.current !== null) clearTimeout(timer.current); }, []);

  return (
    <button className="btn btn-ghost btn-sm" onClick={copy} style={{ fontFamily: "var(--mono)" }}>
      {copied ? "Copied ✓" : label}
    </button>
  );
}

function CopyAgentBrief({ bundle }: { bundle: LabBundle }) {
  const [state, setState] = useState<"idle" | "copied">("idle");
  const timer = useRef<number | null>(null);

  const copy = useCallback(async () => {
    const text = agentBrief(bundle);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return;
    }
    setState("copied");
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 3000);
  }, [bundle]);

  useEffect(() => () => { if (timer.current !== null) clearTimeout(timer.current); }, []);

  return (
    <span style={{ position: "relative", display: "inline-flex", flexDirection: "column", alignItems: "flex-start" }}>
      <button
        className="btn btn-ghost btn-sm"
        onClick={copy}
        style={{ fontFamily: "var(--mono)" }}
        aria-label="Copy prompt for your coding agent"
      >
        {state === "copied" ? "Copied ✓" : "Copy prompt for your coding agent"}
      </button>
      {state === "copied" ? (
        <span
          aria-live="polite"
          role="status"
          className="copy-note"
          style={{
            fontSize: 12,
            color: "var(--ecto)",
            fontFamily: "var(--mono)",
            pointerEvents: "none",
          }}
        >
          Copied — paste it into Kiro, Cursor or Claude Code
        </span>
      ) : (
        <span aria-live="polite" role="status" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }} />
      )}
    </span>
  );
}

/** Copyable `git apply resurrection.patch && npm install && npm test` line. */
const APPLY_CMD = "git apply resurrection.patch && npm install && npm test";

function CopyApplyCommand() {
  const [state, setState] = useState<"idle" | "copied">("idle");
  const timer = useRef<number | null>(null);

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(APPLY_CMD);
    } catch {
      return;
    }
    setState("copied");
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 2000);
  }, []);

  useEffect(() => () => { if (timer.current !== null) clearTimeout(timer.current); }, []);

  return (
    <div style={{ overflowX: "auto", maxWidth: "100%", paddingTop: 6 }}>
      <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        <code
          style={{
            fontFamily: "var(--mono)",
            fontSize: 12,
            color: "var(--text)",
            overflowWrap: "anywhere",
            opacity: 0.7,
            userSelect: "all",
          }}
        >
          {APPLY_CMD}
        </code>
        <span style={{ position: "relative", display: "inline-flex", flexDirection: "column", alignItems: "flex-start", flexShrink: 0 }}>
          <button
            className="btn btn-ghost btn-sm"
            onClick={copy}
            style={{ fontFamily: "var(--mono)", fontSize: 11 }}
            aria-label="Copy git apply command"
          >
            {state === "copied" ? "Copied ✓" : "copy"}
          </button>
          {state === "copied" ? (
            <span
              aria-live="polite"
              role="status"
              className="copy-note"
              style={{ fontSize: 11, color: "var(--ecto)", fontFamily: "var(--mono)", pointerEvents: "none" }}
            >
              Copied — paste into your terminal
            </span>
          ) : (
            <span aria-live="polite" role="status" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }} />
          )}
        </span>
      </span>
    </div>
  );
}

function SummaryStrip({ report }: { report: LabBundle["report"] }) {
  const { broken, fixed, needYou } = summarize(report);
  const { summaryLabels: lbl } = useStrings();
  return (
    <div className="summary-strip">
      <span className="ss-broken">
        <b>{broken}</b> {lbl.broken}
      </span>
      <span
        className="ss-fixed"
        title="codemod: an automated code edit applied by the engine"
      >
        <b>{fixed}</b> {lbl.fixed}
      </span>
      <span className="ss-need-you" style={needYou > 0 ? { color: "var(--amber)" } : undefined}>
        <b>{needYou}</b> {lbl.needYou}
      </span>
    </div>
  );
}

const EVIDENCE_DOT: Record<string, string> = {
  green: "var(--ecto)",
  amber: "var(--amber)",
  red: "var(--blood)",
  grey: "var(--faint)",
};

function EvidenceBanner({ bundle }: { bundle: LabBundle }) {
  const { evidenceLabels } = useStrings();
  const levels: EvidenceLevels = evidenceLevels(bundle, evidenceLabels);
  return (
    <div className="evidence-banner">
      {levels.map((row, i) => (
        <div key={i} className="eb-row">
          <span
            className="eb-dot"
            style={{ background: EVIDENCE_DOT[row.colour] }}
            aria-hidden="true"
          />
          <span className="eb-label">{row.label}</span>
          <span className="eb-status">
            {row.href ? (
              <a href={row.href} target="_blank" rel="noreferrer">
                {row.status} ↗
              </a>
            ) : (
              row.status
            )}
            {row.tag ? (
              <span
                className="chip"
                title="specimen: a bundled legacy repo verified against the engine"
                style={{ marginLeft: 8 }}
              >
                {row.tag}
              </span>
            ) : null}
          </span>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// RuntimeVerdictCard — compact "Will it run on Node 22 / 24?" card

type ChipState = "yes" | "no" | "grey";

function NodeChip({ major, state, note }: { major: 22 | 24; state: ChipState; note?: string }) {
  const color =
    state === "yes"
      ? "var(--ecto)"
      : state === "no"
      ? "var(--blood)"
      : "var(--faint)";
  const bg =
    state === "yes"
      ? "var(--ecto-dim)"
      : state === "no"
      ? "var(--blood-dim)"
      : "rgba(111,101,96,0.14)";
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        fontFamily: "var(--mono)",
        fontSize: 12,
        color,
        background: bg,
        border: `1px solid ${color}`,
        borderRadius: 999,
        padding: "3px 10px",
        whiteSpace: "nowrap",
      }}
    >
      <span
        style={{ width: 7, height: 7, borderRadius: "50%", background: color, flexShrink: 0 }}
        aria-hidden="true"
      />
      Node {major}
      {note ? <span style={{ opacity: 0.8 }}>· {note}</span> : null}
    </span>
  );
}

function verdictChipState(v: RuntimeVerdict, col: "as-is" | "after"): ChipState {
  if (col === "as-is") {
    return v.asIs === "no" ? "no" : "grey";
  }
  // After-patch column.
  if (v.verdict === "after patch: yes (generated tests)") return "yes";
  if (v.verdict === "after patch: needs you") return "grey";
  // "not verified here" or any other — grey (unknown)
  return "grey";
}

function verdictLabel(v: RuntimeVerdict, col: "as-is" | "after"): string {
  if (col === "as-is") {
    return v.asIs === "no" ? `no — ${v.asIsReason}` : v.asIsReason;
  }
  if (v.verdict === "after patch: yes (generated tests)") return "yes (generated tests)";
  if (v.verdict === "after patch: needs you") return "needs you";
  return "not verified here";
}

function RuntimeVerdictCard({ bundle }: { bundle: LabBundle }) {
  const v = runtimeVerdict(bundle);
  const asisState = verdictChipState(v, "as-is");
  const afterState = verdictChipState(v, "after");

  return (
    <div className="rv-card" aria-label="Node 22 / 24 compatibility verdict">
      <div className="rv-title">Will it run on Node 22 / 24?</div>
      <div className="rv-cols">
        <div className="rv-col">
          <div className="rv-col-head">As-is</div>
          <div className="rv-chips">
            <NodeChip major={22} state={asisState} />
            <NodeChip major={24} state="grey" note="not run" />
          </div>
          <div className="rv-col-label" style={{ color: asisState === "no" ? "var(--blood)" : "var(--faint)" }}>
            {verdictLabel(v, "as-is")}
          </div>
        </div>
        <div className="rv-divider" aria-hidden="true">→</div>
        <div className="rv-col">
          <div className="rv-col-head">After our patch</div>
          <div className="rv-chips">
            <NodeChip major={22} state={afterState} />
            <NodeChip major={24} state="grey" note={afterState === "yes" ? "in the new CI matrix, not run yet" : "not run"} />
          </div>
          <div
            className="rv-col-label"
            style={{
              color:
                afterState === "yes"
                  ? "var(--ecto)"
                  : afterState === "no"
                  ? "var(--blood)"
                  : "var(--faint)",
            }}
          >
            {verdictLabel(v, "after")}
          </div>
        </div>
      </div>
      <div className="rv-next">{v.next}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// CauseExcerpt — hand-annotated code snippet in the Diagnose callout
/**
 * A small code excerpt with a red-pencil loop around the offending expression
 * and a short handwritten note. The loop is an SVG inside an inline-block span
 * that wraps the expression itself, so it follows the real text width (no
 * character-width guessing) and scrolls with the code on narrow screens.
 */
function CauseExcerpt({ bundle }: { bundle: LabBundle }) {
  const cod = causeOfDeath(bundle.report, bundle.files);
  if (!cod) return null;
  const hl = cod.highlight;
  return (
    <div className="cause-x">
      <div className="cause-x-ref">{cod.file}:{cod.line}</div>
      <div className="cause-x-code" role="figure" aria-label={`${cod.file} line ${cod.line}: ${cod.note}`}>
        {cod.snippetLines.map((sl) => {
          const hit = sl.n === cod.line;
          return (
            <div key={sl.n} className={hit ? "cause-x-line hit" : "cause-x-line"}>
              <span className="cause-x-n">{sl.n}</span>
              <span className="cause-x-t">
                {hit && hl ? (
                  <>
                    {sl.text.slice(0, hl.start)}
                    <span className="pencil">
                      {sl.text.slice(hl.start, hl.end)}
                      <svg aria-hidden="true" viewBox="0 0 100 40" preserveAspectRatio="none">
                        <path d="M6 22 C 6 6, 40 3, 62 4 C 86 5, 97 12, 95 22 C 93 33, 66 37, 44 36 C 18 35, 3 30, 5 19 C 6 13, 14 9, 24 8" />
                      </svg>
                    </span>
                    {sl.text.slice(hl.end)}
                  </>
                ) : (
                  sl.text
                )}
              </span>
            </div>
          );
        })}
      </div>
      {hl ? <div className="cause-x-note">↑ {cod.note}</div> : null}
    </div>
  );
}

export function Lab({ bundle }: { bundle: LabBundle }) {
  const { report, verify, meta } = bundle;
  const [stage, setStage] = useState<Stage>("diagnose");
  const [resurrected, setResurrected] = useState(false);
  const v = report.vitals;

  const risenLabel = isOwnTestRed(bundle) ? "risen under generated tests" : "resurrected";

  const dead = report.deps.filter((d) => d.status === "dead" || d.status === "deprecated").length;
  const breaking = report.code.filter((c) => (c.severity === "fatal" || c.severity === "critical") && c.rule !== "callback-to-promise").length;

  return (
    <>
      <div className="lab-head">
        <div>
          <div className="crumbs">
            <Link href="/">morgue</Link> / {bundle.source === "github" ? "exhumed from GitHub" : bundle.source === "risen" ? <Link href="/risen">hall of the risen</Link> : "specimen"} / {meta.id}
          </div>
          <h1>{meta.title}</h1>
          {meta.epitaph ? <div className="sub">{meta.epitaph}</div> : null}
          <div className="toe">
            <span>
              era <b>{meta.era}</b>
            </span>
            <span>
              † <b>{meta.dateOfDeath}</b>
            </span>
            <span>
              files <b>{v.jsFiles}</b> · lines <b>{v.totalLines}</b>
            </span>
            {bundle.repoUrl ? (
              <a href={bundle.repoUrl} target="_blank" rel="noreferrer">
                view on GitHub ↗
              </a>
            ) : null}
            {bundle.ciRunUrl ? (
              <a href={bundle.ciRunUrl} target="_blank" rel="noreferrer">
                CI run ↗
              </a>
            ) : null}
            {bundle.source !== "specimen" ? <CopyLink /> : <CopyLink label="Share certificate" />}
          </div>
        </div>
        <div className="pulse-pair">
          <div className="pulse dead">
            <div className="lbl" title="pulse: 0–100 health score">pulse · before</div>
            <PulseRing value={v.pulseBefore} tone="dead" />
          </div>
          <div className={`pulse ${resurrected ? "alive" : "pending"}`}>
            <div className="lbl" title="pulse: 0–100 health score">pulse · after</div>
            <PulseRing value={resurrected ? v.pulseAfter : null} tone={resurrected ? "alive" : "pending"} />
            {!resurrected ? <div className="lbl">after Resurrect ↓</div> : null}
          </div>
        </div>
      </div>

      <SummaryStrip report={report} />
      {bundle.source === "github" && (
        <div style={{ fontFamily: "var(--mono)", fontSize: 12, color: "var(--faint)", padding: "6px 0 2px", letterSpacing: 0 }}>
          Run it yourself:{" "}
          <span style={{ color: "var(--bone)", opacity: 0.6 }}>
            npm run necro -- {bundle.meta.id} --out ./out{"  ·  "}cd out &amp;&amp; npm install &amp;&amp; npm test
          </span>
        </div>
      )}
      <EvidenceBanner bundle={bundle} />

      <div className="stages" role="tablist">
        <button className={stage === "diagnose" ? "on" : ""} onClick={() => setStage("diagnose")} role="tab">
          <span className="n">01</span> Diagnose
        </button>
        <button className={stage === "ritual" ? "on" : ""} onClick={() => setStage("ritual")} role="tab">
          <span className="n">02</span> Resurrect
        </button>
        <button className={stage === "compare" ? "on" : ""} onClick={() => setStage("compare")} disabled={!resurrected} role="tab" title={resurrected ? "" : "Perform the ritual first"}>
          <span className="n">03</span> Before / After
        </button>
        <span className="spacer" />
      </div>

      {bundle.notes?.length ? (
        <div className="callout kiro">
          <div className="skull">ℹ</div>
          <div>
            <div className="k">lab notes</div>
            {bundle.notes.map((n) => (
              <div key={n} className="v" style={{ fontSize: 13 }}>
                {n}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {stage === "diagnose" && <Diagnose bundle={bundle} dead={dead} breaking={breaking} onNext={() => setStage("ritual")} />}
      {stage === "ritual" && (
        <Ritual
          bundle={bundle}
          done={resurrected}
          onDone={() => setResurrected(true)}
          onCompare={() => {
            setResurrected(true);
            setStage("compare");
          }}
        />
      )}
      {stage === "compare" && resurrected && <Compare bundle={bundle} />}
    </>
  );
}

function Diagnose({ bundle, dead, breaking, onNext }: { bundle: LabBundle; dead: number; breaking: number; onNext: () => void }) {
  const r = bundle.report;
  const suggestions = r.code.filter((c) => c.rule === "callback-to-promise");
  const breakingCode = r.code.filter((c) => c.rule !== "callback-to-promise");
  return (
    <div>
      <RuntimeVerdictCard bundle={bundle} />
      <div className="callout">
        <div className="skull">☠</div>
        <div>
          <div className="k">cause of death</div>
          <div className="v">{r.vitals.causeOfDeath}</div>
          <CauseExcerpt bundle={bundle} />
        </div>
      </div>

      <div className="vitals">
        <div className="vital">
          <div className="n">{r.deps.length}</div>
          <div className="l">dependencies audited</div>
        </div>
        <div className={`vital ${dead ? "bad" : ""}`}>
          <div className="n">{dead}</div>
          <div className="l">dead or deprecated</div>
        </div>
        <div className={`vital ${breaking ? "bad" : ""}`}>
          <div className="n">{breaking}</div>
          <div className="l">breaking call sites</div>
        </div>
        <div className={`vital ${r.configs.length ? "warn" : ""}`}>
          <div className="n">{r.configs.length}</div>
          <div className="l">config fossils</div>
        </div>
      </div>

      <div className="panel">
        <header>
          <h3>Dependency graveyard</h3>
          <span className="meta">live npm registry · {r.generatedAt.slice(0, 10)}</span>
        </header>
        <div className="scroll-x">
          <table className="grave">
            <thead>
              <tr>
                <th>package</th>
                <th>declared</th>
                <th>latest</th>
                <th>status</th>
                <th>diagnosis</th>
                <th>treatment</th>
              </tr>
            </thead>
            <tbody>
              {r.deps.map((d) => (
                <tr key={d.section + d.name}>
                  <td className="pkg">
                    {d.name}
                    {d.section === "devDependencies" ? <span className="note"> dev</span> : null}
                  </td>
                  <td className="ver">{d.declared}</td>
                  <td className="ver">{d.latest ?? "?"}</td>
                  <td>
                    <span className={`status ${d.status}`} style={{ display: "inline-flex", alignItems: "center" }}>
                      <DepStatusIcon status={d.status} />
                      {d.status}
                    </span>
                  </td>
                  <td className="cause">{d.cause}</td>
                  <td>
                    <span className={`act ${d.action.type}`}>{fmtAction(d)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {r.configs.length ? (
        <div className="panel">
          <header>
            <h3>Config fossils</h3>
            <span className="meta">{r.configs.length}</span>
          </header>
          <ul className="findings">
            {r.configs.map((c) => (
              <li key={c.id}>
                <span className={`sev ${c.severity}`} title={SEV_LABEL[c.severity]} />
                <div>
                  <div className="msg">{c.title}</div>
                  <div className="cause">{c.cause}</div>
                  <div className="snip">→ {c.remedy}</div>
                </div>
                <span className="where">{c.file}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="panel">
        <header>
          <h3>Breaking changes in the code</h3>
          <span className="meta">
            {breakingCode.filter((c) => c.fixed).length} patchable · {breakingCode.filter((c) => !c.fixed).length} flagged
          </span>
        </header>
        {breakingCode.length ? (
          <>
            <ByFileChart breakingCode={breakingCode} />
            <ul className="findings">
            {breakingCode.map((c, i) => (
              <li key={i}>
                <span className={`sev ${c.severity}`} title={SEV_LABEL[c.severity]} />
                <div>
                  <div className="msg">
                    {c.message} {c.fixed ? null : <span className="status fossil">manual</span>}
                  </div>
                  <div className="snip">{c.snippet}</div>
                </div>
                <span className="where">
                  {c.file}:{c.line}
                </span>
              </li>
            ))}
          </ul>
          </>
        ) : (
          <div className="note" style={{ padding: 18 }}>
            No known breaking API usage found in the scanned sources.
          </div>
        )}
      </div>

      {suggestions.length ? (
        <div className="panel">
          <header>
            <h3>Suggestions <span className="meta" style={{ fontWeight: "normal" }}>(optional modernisation)</span></h3>
            <span className="meta">{suggestions.length} hint{suggestions.length === 1 ? "" : "s"} · won't block resurrection</span>
          </header>
          <ul className="findings">
            {suggestions.map((c, i) => (
              <li key={i}>
                <span className={`sev ${c.severity}`} title={SEV_LABEL[c.severity]} />
                <div>
                  <div className="msg">{c.message}</div>
                  <div className="snip">{c.snippet}</div>
                </div>
                <span className="where">
                  {c.file}:{c.line}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="panel">
        <header>
          <h3>Migration plan</h3>
          <span className="meta">generated from .kiro/specs/migration-plan</span>
        </header>
        <div className="plan">
          {r.plan
            .filter((s) => s.items.length)
            .map((s, i) => (
              <div className="step" key={s.phase}>
                <h4>
                  <span className="n">{String(i + 1).padStart(2, "0")}</span>
                  {s.title}
                </h4>
                <ul>
                  {s.items.slice(0, 12).map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                  {s.items.length > 12 ? <li>…and {s.items.length - 12} more</li> : null}
                </ul>
              </div>
            ))}
        </div>
      </div>

      <div className="toolbar">
        <span className="grow" />
        <button className="btn btn-ecto" onClick={onNext}>
          Proceed to the ritual ⚡
        </button>
      </div>
    </div>
  );
}

function Ritual({ bundle, done, onDone, onCompare }: { bundle: LabBundle; done: boolean; onDone: () => void; onCompare: () => void }) {
  const script = useMemo(() => buildScriptLines(bundle), [bundle]);
  const { ritualLabels } = useStrings();
  const [phase, setPhase] = useState(done ? PHASES.length : -1);
  const [lines, setLines] = useState<Line[]>(done ? script.flat() : []);
  const timers = useRef<number[]>([]);
  const outRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    outRef.current?.scrollTo({ top: outRef.current.scrollHeight });
  }, [lines]);

  const start = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setLines([]);
    let t = 200;
    script.forEach((phaseLines, pi) => {
      timers.current.push(window.setTimeout(() => setPhase(pi), t));
      for (const l of phaseLines) {
        t += 70 + Math.min(110, l.text.length * 1.5);
        timers.current.push(window.setTimeout(() => setLines((prev) => [...prev, l]), t));
      }
      t += 450;
    });
    timers.current.push(
      window.setTimeout(() => {
        setPhase(PHASES.length);
        onDone();
      }, t),
    );
  };

  const skip = () => {
    timers.current.forEach(clearTimeout);
    setLines(script.flat());
    setPhase(PHASES.length);
    onDone();
  };

  const running = phase >= 0 && phase < PHASES.length;
  const finished = phase >= PHASES.length;

  // Derive heading text and colour from i18n strings instead of the hardcoded lab-logic helper.
  const heading: { text: string; colour?: string } = (() => {
    if (bundle.source === "specimen") return { text: ritualLabels.specimenLives };
    if (bundle.source === "risen" && isOwnTestRed(bundle)) return { text: ritualLabels.risenOwnRed, colour: "var(--amber)" };
    if (bundle.source === "github") return { text: ritualLabels.githubPatched };
    return { text: ritualLabels.githubPatched };
  })();

  return (
    <div className="ritual">
      <div className="altar">
        <h3 style={heading.colour ? { color: heading.colour } : undefined}>
          {finished ? heading.text : "Perform the resurrection"}
        </h3>
        <p>
          {bundle.verify
            ? "Replays the real pipeline run: audit, codemods, test generation, and the npm install + node --test evidence captured for this specimen."
            : "Runs the engine output for this repository. Verification happens on your machine — download the resurrected body afterwards."}
        </p>
        <Ecg alive={finished} />
        <ul className="phase-list">
          {PHASES.map((p, i) => (
            <li key={p.id} className={i < phase || finished ? "done" : i === phase ? "active" : ""}>
              <span className="dot">{i < phase || finished ? "✓" : ""}</span>
              {p.label}
            </li>
          ))}
        </ul>
        {!running && !finished ? (
          <button className="btn btn-ecto" onClick={start}>
            ⚡ Resurrect
          </button>
        ) : null}
        {running ? (
          <button className="btn btn-ghost btn-sm" onClick={skip}>
            Skip the incantation
          </button>
        ) : null}
        {finished ? (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className="btn btn-ecto" onClick={onCompare}>
              Compare before / after →
            </button>
            <button className="btn btn-ghost btn-sm" onClick={start}>
              Replay
            </button>
          </div>
        ) : null}
      </div>
      <div className="terminal">
        <div className="bar">
          <i />
          <i />
          <i />
          <span>necro@lab — {bundle.meta.title}</span>
        </div>
        <div className="out" ref={outRef}>
          {lines.length === 0 ? <div className="ln dim">awaiting the ritual…</div> : null}
          {lines.map((l, i) => (
            <div key={i} className={`ln ${l.cls ?? ""}`}>
              {l.text}
            </div>
          ))}
          {running ? <span className="cursor" /> : null}
        </div>
      </div>
    </div>
  );
}

function RunSide({ title, run, kind }: { title: string; run: RunResult; kind: "before" | "after" }) {
  const total = run.tests.pass + run.tests.fail;
  return (
    <div className={`side ${kind}`}>
      <h3>{title}</h3>
      <div className="big-score">
        {run.tests.pass}/{total}
        <small>tests passing</small>
      </div>
      <div className="rows">
        <div className="row">
          <span>npm install</span>
          <span className={run.install.ok ? "yes" : "no"}>{run.install.ok ? "✓ ok" : "✗ failed"}</span>
        </div>
        <div className="row">
          <span>node --test</span>
          <span className={run.tests.fail ? "no" : "yes"}>{run.tests.fail ? `✗ ${run.tests.fail} failing` : "✓ green"}</span>
        </div>
        {run.checks.map((c) => (
          <div className="row" key={c.name}>
            <span>{c.command}</span>
            <span className={c.ok ? "yes" : "no"}>{c.ok ? "✓ ok" : "✗ failed"}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Compare({ bundle }: { bundle: LabBundle }) {
  const { report, verify } = bundle;
  const risenLabel = isOwnTestRed(bundle) ? "risen under generated tests" : "resurrected";
  const patches = report.patches;
  const firstCode = patches.find((p) => p.kind === "modified" && p.path !== "package.json") ?? patches[0];
  const [sel, setSel] = useState<string>(firstCode?.path ?? "");
  const current: FilePatch | undefined = patches.find((p) => p.path === sel);

  const download = () => {
    const tree = applyPatches(bundle.files, report);
    tree["NECROPSY.md"] = renderNecropsy(report, verify);
    tree["AGENTS.md"] = agentBrief(bundle);
    tree["resurrection.patch"] = gitPatch(report.patches);
    const zip = zipSync(Object.fromEntries(Object.entries(tree).map(([p, c]) => [`${bundle.report.vitals.name}-resurrected/${p}`, strToU8(c)])), { level: 6 });
    const url = URL.createObjectURL(new Blob([zip as BlobPart], { type: "application/zip" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${bundle.report.vitals.name}-resurrected.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const downloadPatch = () => {
    const content = gitPatch(report.patches);
    const url = URL.createObjectURL(new Blob([content], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "resurrection.patch";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const downloadNecropsy = () => {
    const url = URL.createObjectURL(new Blob([renderNecropsy(report, verify)], { type: "text/markdown" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `NECROPSY-${bundle.report.vitals.name}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return (
    <div>
      {verify ? (
        <div className="verdict">
          <RunSide title={`† before — legacy tree on ${verify.node}`} run={verify.before} kind="before" />
          <RunSide title={`⚡ after — resurrected on ${verify.node}`} run={verify.after} kind="after" />
        </div>
      ) : (
        <div className="callout kiro">
          <div className="skull">⚗</div>
          <div>
            <div className="k">verification happens on your machine</div>
            <div className="v" style={{ fontSize: 13 }}>
              Download the resurrected body, then <code>npm install &amp;&amp; npm test</code>. The {report.tests.reduce((s, t) => s + t.cases, 0)} generated
              regression tests also run against the original tree, so you can see exactly what changed.
            </div>
          </div>
        </div>
      )}

      <div className="toolbar">
        <span className="note">
          {patches.filter((p) => p.kind === "modified").length} modified · {patches.filter((p) => p.kind === "added").length} added ·{" "}
          {patches.filter((p) => p.kind === "deleted").length} deleted
        </span>
        <span className="grow" />
        {bundle.source === "risen" ? (
          <>
            <button className="btn btn-ghost btn-sm" onClick={downloadPatch}>
              ⬇ resurrection.patch
            </button>
            <button className="btn btn-ghost btn-sm" onClick={downloadNecropsy}>
              ⬇ NECROPSY.md
            </button>
            {bundle.ciRunUrl ? (
              <a className="btn btn-ecto btn-sm" href={bundle.ciRunUrl} target="_blank" rel="noreferrer">
                Open the CI run ↗
              </a>
            ) : null}
            <CopyAgentBrief bundle={bundle} />
          </>
        ) : (
          <>
            <button className="btn btn-ghost btn-sm" onClick={downloadPatch}>
              ⬇ resurrection.patch
            </button>
            <button className="btn btn-ecto btn-sm" onClick={download}>
              ⬇ Download resurrected repo (.zip)
            </button>
            <CopyAgentBrief bundle={bundle} />
          </>
        )}
      </div>
      <CopyApplyCommand />

      <div className="panel">
        <header>
          <h3>Surgery diff</h3>
          <span className="meta">{current?.path}</span>
        </header>
        <div className="files">
          <div className="filelist">
            {patches.map((p) => (
              <button key={p.path} className={p.path === sel ? "on" : ""} onClick={() => setSel(p.path)} title={p.path}>
                <span className={`k ${p.kind}`}>{p.kind === "modified" ? "M" : p.kind === "added" ? "+" : "−"}</span>
                <span className="p">{p.path}</span>
              </button>
            ))}
          </div>
          <div className="diffpane">
            {current?.reasons.length ? (
              <div className="why">
                {current.reasons.slice(0, 14).map((r) => (
                  <span key={r} className="chip">
                    {r}
                  </span>
                ))}
              </div>
            ) : null}
            {current ? <DiffView key={current.path} before={current.before} after={current.after} /> : null}
          </div>
        </div>
      </div>

      {verify ? (
        <div className="panel">
          <header>
            <h3>Regression test board</h3>
            <span className="meta">same generated suite, both trees</span>
          </header>
          <div className="tests">
            {(["before", "after"] as const).map((k) => (
              <div key={k}>
                <div className="col-h">
                  {k === "before" ? "† legacy" : `⚡ ${risenLabel}`} · {runSummary(verify[k])}
                </div>
                {verify[k].tests.cases.length === 0 ? <div className="tcase note">no test results — the suite could not start</div> : null}
                {verify[k].tests.cases.map((c, i) => (
                  <div className="tcase" key={i}>
                    <span className={`i ${c.ok ? "yes" : "no"}`}>{c.ok ? "✓" : "✗"}</span>
                    <div>
                      <div className="nm">{c.name}</div>
                      {!c.ok && c.error ? <div className="e">{c.error.split("\n").slice(0, 3).join("\n")}</div> : null}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <details className="log">
            <summary>legacy npm install log</summary>
            <pre className="logbox">{verify.before.install.log}</pre>
          </details>
          <details className="log">
            <summary>resurrected node --test output</summary>
            <pre className="logbox">{verify.after.tests.log}</pre>
          </details>
        </div>
      ) : null}
    </div>
  );
}
