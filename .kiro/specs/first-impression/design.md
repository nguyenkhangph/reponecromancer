# Design — First impression (honest numbers, honest status)

## Overview

This feature adds no new routes and touches no engine code. All changes are
UI-layer: two new pure-function modules (`lib/summary.ts`, `lib/errors.ts`, 
`lib/i18n.ts`), edits to three existing components
(`app/page.tsx`, `components/Lab.tsx`, `components/ExhumeClient.tsx`,
`components/bits.tsx`), and unit tests for every pure function.

---

## lib/summary.ts

Two exports, both pure (no I/O, no side effects):

### `summarize(report: NecropsyReport): Summary`

```ts
export interface Summary {
  broken: number;   // fatal/critical code findings (non-callback) + dead/deprecated deps
  fixed:  number;   // fixed code findings + removed/replaced deps
  needYou: number;  // unfixed code findings (non-callback)
}
```

Counting rules map directly to U1 acceptance criteria 2:

| Field | Source |
|---|---|
| `broken` | `code.filter(c => (c.severity==='fatal'\|\|c.severity==='critical') && c.rule!=='callback-to-promise').length` + `deps.filter(d => d.status==='dead'\|\|d.status==='deprecated').length` |
| `fixed` | `code.filter(c => c.fixed).length` + `deps.filter(d => d.action.type==='remove'\|\|d.action.type==='replace').length` |
| `needYou` | `code.filter(c => !c.fixed && c.rule!=='callback-to-promise').length` |

### `evidenceLevels(bundle: LabBundle): EvidenceLevels`

```ts
export type EvidenceColour = "green" | "amber" | "red" | "grey";

export interface EvidenceRow {
  label:   string;
  status:  string;
  colour:  EvidenceColour;
  tag?:    string;        // e.g. "SYNTHETIC"
  href?:   string;        // CI run link
}

export type EvidenceLevels = [EvidenceRow, EvidenceRow, EvidenceRow];
//                            static      generated     own tests
```

Logic table (matches U2 acceptance criteria 2–4):

| Row | Condition | status | colour | tag/href |
|---|---|---|---|---|
| Static analysis | always | "ran live" | green | — |
| Generated tests | source="github" | "not run here; run them on your machine or in CI" | amber | — |
| Generated tests | source="specimen" | "ran in CI on Node 22 — synthetic specimen" | green | tag="SYNTHETIC" |
| Generated tests | source="risen" | "ran in GitHub Actions on Node 22" | green | href=ciRunUrl |
| Own tests | source="risen", ownTest.ok=true | "pass" | green | — |
| Own tests | source="risen", ownTest.ok=false | "still red" | red | — |
| Own tests | other | "not run" | grey | — |

`evidenceLevels` accepts a `LabBundle` and reads `bundle.source`, `bundle.ciRunUrl`, and
`bundle.verify` (cast to `{ ownTest?: { ok: boolean } | null }` — the `ownTest` field is
present on `RisenRecord`-derived bundles). To keep `lib/summary.ts` free of the
`RisenRecord` import, the bundle is typed as `Pick<LabBundle, "source" | "ciRunUrl"> & { ownTest?: { ok: boolean } | null }`.

---

## lib/errors.ts

Single export:

```ts
export function nextStepFor(status: number): string
```

A plain `switch` over the five documented status codes with a `default` case.
No I/O. Status codes and copy are fixed by U12 acceptance criteria 2.

---

## lib/i18n.ts

```ts
export type Lang = "en" | "vi";

export interface Strings {
  heroH1:       string;          // rendered as JSX — caller splits on "modern Node" for <em>
  heroH1Em:     string;          // the emphasised fragment, for callers that need it separately
  lede:         string;
  subLine:      string;
  steps:        [string, string, string];
  notBox:       [string, string, string, string];
  analyzeBtn:   string;
  summaryLabels: { broken: string; fixed: string; needYou: string };
  evidenceLabels: {
    staticRow:    string;
    genTestsRow:  string;
    ownTestsRow:  string;
    ranLive:      string;
    notRunHere:   string;
    ranCISpecimen: string;
    ranCIRisen:   string;
    ownPass:      string;
    ownRed:       string;
    notRun:       string;
  };
}

export const STRINGS: Record<Lang, Strings> = { en: { … }, vi: { … } };
```

The `vi` object is natural Vietnamese authored for this spec; it is not a
mechanical translation. The UI only renders whichever language the toggle
selects — there is no server-side locale detection.

**localStorage integration** lives in `components/bits.tsx` where `TopBar` is
defined. It is a client component:

```ts
"use client";
function useLang(): [Lang, (l: Lang) => void] {
  const [lang, setLangState] = useState<Lang>(() => {
    try { return (localStorage.getItem("lang") as Lang) ?? "en"; }
    catch { return "en"; }
  });
  const setLang = (l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem("lang", l);
      document.documentElement.lang = l;
    } catch { /* SSR or private mode */ }
  };
  return [lang, setLang];
}
```

The `lang` value must be threaded from `TopBar` down to consumers.
Because `TopBar` and the hero section are in different subtrees, the cleanest
approach is a small `LangContext` (React context) exported from `lib/i18n.ts`,
provided by a `LangProvider` wrapper in the root layout and consumed by any
component that renders translated copy.

---

## app/page.tsx — hero section changes (U3, U13)

The hero `<section>` is a server component; the translated copy comes from the
`"en"` default of `STRINGS` for SSR, then hydrates via `LangContext` on the
client. The eyebrow, h1, lede, sub-line, numbered steps, and "This is not…"
box all consume `useStrings()` (a thin hook that calls `useContext(LangContext)`
and returns `STRINGS[lang]`).

The `ExhumeForm` submit button label is controlled by `strings.analyzeBtn`.
`ExhumeForm` must accept an optional `label` prop that defaults to "⚡ Analyze".

The numbered steps are rendered as an `<ol>` with the existing design-token
spacing; no new CSS class is required beyond `.steps-list` for styling.

The "This is not…" box is a `<div className="not-box">` with an `<ul>`. Its
amber border uses `border: 1px solid var(--amber)` inline or via a new CSS
class. It must not share the `.callout` class used for error/warning callouts
in the lab.

---

## components/ExhumeClient.tsx — loading and errors (U5, U12)

**Loading state:**
- Remove `STEPS` and the `setInterval` that advances `step`.
- Add a new `elapsed` state initialised to `0`.
- In the same `useEffect`, start `setInterval(() => setElapsed(s => s + 1), 1000)` after the fetch begins, and clear it in the cleanup function alongside clearing `alive`.
- Render: `"Fetching github.com/{repo} and checking every dependency against the npm registry… ({elapsed}s)"`.

**Error state:**
- Keep the `error` state as `string | null` but add a companion `status` state (`number | null`) to record the HTTP status code.
- In the `.then` branch, when `!r.ok`, call `setStatus(r.status)` and `setError(nextStepFor(r.status))`.
- In the error render branch, replace `{error}` with the mapped message; the raw API `.error` field is no longer shown.
- Keep the ECG flatline, the `☠` sigil, and the link to `/#specimens`.

---

## components/Lab.tsx — summary strip and evidence banner (U1, U2, U6, U11)

**Placement:** both strips are rendered inside `Lab()`, between the closing
`</div>` of `lab-head` and the opening `<div className="stages">`.

**Summary strip** (`<SummaryStrip>` sub-component):
- Calls `summarize(report)`.
- Renders three `<span>` items. The "fixed" item carries
  `title="codemod: an automated code edit applied by the engine"`.
- When `needYou > 0`, the "need you" span uses `color: var(--amber)`.

**Evidence banner** (`<EvidenceBanner>` sub-component):
- Calls `evidenceLevels(bundle)`.
- Renders three rows, each with a colour-coded dot and a label.
- When `bundle.source === "risen"` and `ownTest.ok === false`, the word
  "resurrected" is replaced with "risen under generated tests" throughout the
  `Lab` component for that render. This is enforced by a local constant:
  ```ts
  const risenLabel = isOwnTestRed(bundle) ? "risen under generated tests" : "resurrected";
  ```
  `isOwnTestRed` is a one-line helper (not exported) that checks
  `bundle.source === "risen" && (bundle as any).ownTest?.ok === false`.

**Glossary `title` attributes (U11):**
- `pulse` label elements: `title="pulse: 0–100 health score"` (`.lbl` divs in
  the pulse pair).
- `codemod` label: already on the summary strip "fixed" span; also added to
  the "codemod rules" count in the homepage phases section if it appears.
- `specimen` label: added to the SYNTHETIC badge in the evidence banner.

---

## components/bits.tsx — VI/EN toggle (U10)

`TopBar` gains two changes:
1. A `useLang()` call (the hook described in lib/i18n.ts above).
2. A `<LangToggle lang={lang} onToggle={setLang} />` rendered at the right of
   the `<nav>`, before the `badge-kiro` span.

```tsx
function LangToggle({ lang, onToggle }: { lang: Lang; onToggle: (l: Lang) => void }) {
  return (
    <span className="lang-toggle" aria-label="language toggle">
      <button className={lang === "vi" ? "on" : ""} onClick={() => onToggle("vi")}>VI</button>
      {" | "}
      <button className={lang === "en" ? "on" : ""} onClick={() => onToggle("en")}>EN</button>
    </span>
  );
}
```

`TopBar` becomes `"use client"` to hold the `useLang` hook. The rest of the
component is unchanged. `LangContext` is provided by a client wrapper
`<LangProvider>` in `app/layout.tsx`.

---

## CSS

No new design tokens. New classes needed:

| Class | Purpose |
|---|---|
| `.steps-list` | numbered steps in hero; `counter-reset: step`; each `li::before` increments and renders the counter |
| `.not-box` | "This is not…" container; `border: 1px solid var(--amber)`; `border-radius: 4px`; `padding: 16px` |
| `.summary-strip` | three-number row above stage tabs; uses `display: flex; gap: 24px; font-family: var(--mono)` |
| `.evidence-banner` | three-row evidence table; similar flex column layout |
| `.lang-toggle` | VI/EN buttons; small, muted until active (`color: var(--bone)` active) |

All new classes go in `app/globals.css`.

---

## Data flow summary

```
LabBundle (source, ciRunUrl, ownTest?)
  └─ evidenceLevels()  →  EvidenceLevels  →  <EvidenceBanner>
  └─ summarize(report) →  Summary         →  <SummaryStrip>

HTTP status (from fetch response)
  └─ nextStepFor(status) → string → error display

localStorage / LangContext
  └─ STRINGS[lang]  →  all translated copy in app/page.tsx, ExhumeClient, bits
```

No engine files are touched. `data/presets` and `data/risen` are not touched.
`CLAIMS.md` and `EVIDENCE.md` do not need new entries because no new numbers
are introduced — the summary strip only surfaces numbers already present in
the report.
