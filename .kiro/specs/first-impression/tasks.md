# Tasks — First impression (honest numbers, honest status)

Tasks are ordered so that pure-function modules come first (testable in
isolation), then component edits that consume them, then CSS polish and the
i18n layer.

---

- [ ] 1. **lib/summary.ts** — `summarize` and `evidenceLevels` — _Req U1, U2_

  Create `lib/summary.ts`. Export:
  - `Summary` interface (`broken`, `fixed`, `needYou: number`).
  - `summarize(report: NecropsyReport): Summary` — counts per U1 §2.
  - `EvidenceColour`, `EvidenceRow`, `EvidenceLevels` types.
  - `evidenceLevels(bundle): EvidenceLevels` — logic table in design.md §lib/summary.ts.

  The bundle parameter type is
  `Pick<LabBundle, "source" | "ciRunUrl"> & { ownTest?: { ok: boolean } | null }`
  so the module has no dependency on `lib/risen.ts`.

- [ ] 2. **lib/errors.ts** — `nextStepFor` — _Req U12_

  Create `lib/errors.ts`. Export:
  - `nextStepFor(status: number): string` — `switch` over 400, 404, 422, 429,
    413, with the sentences in U12 §2; `default` returns the "try again"
    message.

- [ ] 3. **Unit tests** — `lib/summary.test.ts`, `lib/errors.test.ts` — _Req U1, U2, U12_

  Create `lib/summary.test.ts` using `node:test` and `node:assert`:
  - `summarize`: at least one test per field, verifying the boundary between
    callback-to-promise exclusion and regular code findings.
  - `evidenceLevels`: one test per branch in the logic table (source="github",
    "specimen", "risen" with ownTest.ok=true, "risen" with ownTest.ok=false).
  - Assert row 1 is always green "ran live".
  - Assert the SYNTHETIC tag appears only for source="specimen".
  - Assert "still red" appears only for risen+ownTest.ok=false.

  Create `lib/errors.test.ts`:
  - One assertion per documented status code (400, 404, 422, 429, 413).
  - One assertion that an undocumented status (e.g. 500) returns the "try again"
    sentence.

  Add both test files to the `"test"` script in `package.json`:
  ```json
  "test": "node --import tsx --test engine/engine.test.ts engine/node-eol.test.ts engine/configs.test.ts lib/summary.test.ts lib/errors.test.ts"
  ```

- [ ] 4. **lib/i18n.ts** — string catalogue and LangContext — _Req U10_

  Create `lib/i18n.ts`. Define and export:
  - `Lang` type (`"en" | "vi"`).
  - `Strings` interface (all fields from design.md §lib/i18n.ts).
  - `STRINGS: Record<Lang, Strings>` with complete `en` and `vi` entries.
    Vietnamese copy must be natural idiomatic Vietnamese.
  - `LangContext` (React context, default `"en"`).
  - `LangProvider` client component that reads `localStorage["lang"]` on mount
    inside `try/catch`, sets `document.documentElement.lang`, and provides the
    context value.
  - `useStrings()` hook that returns `STRINGS[useContext(LangContext)]`.

- [ ] 5. **components/bits.tsx** — VI/EN toggle in TopBar — _Req U10_

  - Add `"use client"` directive to the file (TopBar reads localStorage).
  - Implement `useLang()` hook (design.md §components/bits.tsx).
  - Add `<LangToggle>` sub-component.
  - Render `<LangToggle>` at the right of the `<nav>` element, before the
    `badge-kiro` span.
  - `TopBar` passes `lang` and `setLang` to `LangToggle`; it does not expose
    them to its own callers.

- [ ] 6. **app/layout.tsx** — wrap root with `LangProvider` — _Req U10_

  - Import `LangProvider` from `lib/i18n.ts`.
  - Wrap the `{children}` in `app/layout.tsx` with `<LangProvider>`.
  - No other change to layout.

- [ ] 7. **app/page.tsx** — hero copy rewrite (U3, U13) — _Req U3, U13_

  Replace lines 25–34 (the `<section className="hero">` inner content) with:
  - `<span className="eyebrow">Resurrection lab · online</span>` (unchanged).
  - `<h1>` with `{strings.heroH1}` split on `strings.heroH1Em` for the `<em>`
    wrap (or render as two adjacent text nodes + one `<em>`).
  - `<p className="lede">{strings.lede}</p>`.
  - `<p className="sub-line">{strings.subLine}</p>`.
  - `<ExhumeForm label={strings.analyzeBtn} />`.
  - `<ol className="steps-list">` with three `<li>` items from `strings.steps`.
  - `<div className="not-box"><ul>` with four `<li>` items from `strings.notBox`.
  - Apply `title` attributes for "pulse", "codemod", "specimen" per U3 §7–9
    and U11 §4; a `data-glossary` attribute is acceptable as an alternative if
    CSS tooltips are used.
  - Call `useStrings()` at the top of the page component; because `app/page.tsx`
    is currently a server component, it must become `"use client"` or the
    translated strings must be injected via a child client component
    `<HeroSection />`. Prefer the wrapper component approach to keep RSC
    benefits for the morgue and phases sections.

- [ ] 8. **components/ExhumeClient.tsx** — honest loading + error messages (U5, U12) — _Req U5, U12_

  - Remove `STEPS`, `step` state, and the `setInterval` that advances `step`.
  - Add `elapsed` state (`number`, init `0`).
  - Add `status` state (`number | null`, init `null`).
  - In `useEffect`, after `setBundle(null)`, start
    `setInterval(() => setElapsed(s => s + 1), 1000)` and store its handle
    alongside the existing cleanup.
  - In the `.then` branch, when `!r.ok`: `setStatus(r.status)`;
    `setError(nextStepFor(r.status))`.
  - Loading render: `"Fetching github.com/{repo} and checking every dependency
    against the npm registry… ({elapsed}s)"`.
  - Error render: show `{error}` (which is now already the mapped sentence from
    `nextStepFor`); keep the ECG flatline, `☠` sigil, and `/#specimens` link.
  - Keep the `alive` guard for `setBundle`/`setError` after navigation.

- [ ] 9. **components/Lab.tsx** — summary strip, evidence banner, glossary hints, risen label (U1, U2, U6, U11) — _Req U1, U2, U6, U11_

  - Import `summarize`, `evidenceLevels` from `lib/summary.ts`.
  - Add `<SummaryStrip>` sub-component:
    - Calls `summarize(report)`.
    - Three spans: `{broken} broken`, `{fixed} fixed` (with `title` attribute),
      `{needYou} need you` (amber when `needYou > 0`).
  - Add `<EvidenceBanner>` sub-component:
    - Calls `evidenceLevels(bundle)`.
    - Three rows with colour-coded status and optional tag/href.
  - Render both strips inside `Lab()`, immediately before `<div className="stages">`.
  - Add `isOwnTestRed(bundle)` local helper (design.md §components/Lab.tsx).
  - Replace literal "resurrected"/"alive" strings in `Lab()` with `{risenLabel}`
    when `isOwnTestRed(bundle)` is true.
  - Add `title="pulse: 0–100 health score"` to both `.lbl` divs in the pulse pair.
  - Add `title="specimen: a bundled legacy repo verified against the engine"` to
    the SYNTHETIC badge in `EvidenceBanner`.
  - Add `title="codemod: an automated code edit applied by the engine"` to the
    "fixed" span in `SummaryStrip`.

- [ ] 10. **app/globals.css** — new CSS classes — _Req U3, U13, U1, U2, U10_

  Add the classes listed in design.md §CSS:
  - `.steps-list` (counter-based numbered list).
  - `.not-box` (amber-bordered disclaimer).
  - `.summary-strip` (flex row, mono font).
  - `.evidence-banner` (flex column, three rows).
  - `.lang-toggle` (muted VI/EN buttons).

  Respect existing design tokens; no new custom properties.

- [ ] 11. **Verification**

  Run all checks and confirm they pass:
  ```
  npm test
  npm run typecheck
  npm run check:claims
  npx next build
  ```
