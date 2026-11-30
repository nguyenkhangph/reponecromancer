# Tasks — First impression (honest numbers, honest status)

Tasks are ordered so that pure-function modules come first (testable in
isolation), then component edits that consume them, then CSS polish and the
i18n layer.

---

- [x] 1. **lib/summary.ts** — `summarize` and `evidenceLevels` — _Req U1, U2_

  Create `lib/summary.ts`. Export:
  - `Summary` interface (`broken`, `fixed`, `needYou: number`).
  - `summarize(report: NecropsyReport): Summary` — counts per U1 §2:
    - `broken`: `code.filter(c => (c.severity === "fatal" || c.severity === "critical") && c.rule !== "callback-to-promise").length` +
      `deps.filter(d => d.status === "dead" || d.status === "deprecated").length`.
      This mirrors the vital card at components/Lab.tsx line 120 exactly.
    - `fixed`: `code.filter(c => c.fixed).length` + `deps.filter(d => d.action.type === "remove" || d.action.type === "replace").length`.
    - `needYou`: `code.filter(c => !c.fixed && (c.severity === "fatal" || c.severity === "critical") && c.rule !== "callback-to-promise").length`.
  - `EvidenceColour`, `EvidenceRow`, `EvidenceLevels` types.
  - `evidenceLevels(bundle): EvidenceLevels` — logic table in design.md §lib/summary.ts.

  The bundle parameter type is
  `Pick<LabBundle, "source" | "ciRunUrl"> & { ownTest?: { ok: boolean } | null }`
  so the module has no dependency on `lib/risen.ts`.

- [x] 2. **lib/errors.ts** — `nextStepFor` — _Req U12_

  Create `lib/errors.ts`. Export:
  - `nextStepFor(status: number): string` — `switch` over 400, 404, 422, 429,
    413, with the sentences in U12 §2; `default` returns the "try again"
    message.

- [x] 3. **Unit tests** — `lib/summary.test.ts`, `lib/errors.test.ts` — _Req U1, U2, U12_

  Create `lib/summary.test.ts` using `node:test` and `node:assert`:
  - `summarize`: at least one test per field, verifying the severity filter on
    `broken` and `needYou` (a warning-severity finding with
    `rule !== "callback-to-promise"` must NOT increment `broken`; a
    fatal/critical finding must).
  - `summarize` with preset reports asserting that the code-entry portion of
    `broken` equals
    `report.code.filter(c => (c.severity === "fatal" || c.severity === "critical") && c.rule !== "callback-to-promise").length`,
    confirming the strip matches the Lab's "breaking call sites" vital card
    (components/Lab.tsx line 120) for each preset:
    - crypt-keeper-cli: code portion = 12.
    - ghost-todo-api: code portion = 18.
    - bower-zombie-widget: code portion = 6.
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

  **Bugfix (review):** Added `lib/risen-bundle.test.ts` (24 assertions loading
  real receipts via `risenBundle()`) and added it to the `package.json` test
  script. These tests cover the `ownTest` pass-through, evidence row 2 status,
  `ritualHeading()`, and `buildScriptLines()` output for both
  `learnboost--websocket.io` and `danielbaulig--chat.io`.

- [x] 4. **lib/i18n.tsx** — string catalogue and LangContext — _Req U10_

  Create `lib/i18n.ts`. Define and export:
  - `Lang` type (`"en" | "vi"`).
  - `Strings` interface (all fields from design.md §lib/i18n.ts).
  - `STRINGS: Record<Lang, Strings>` with complete `en` and `vi` entries.
    Vietnamese copy must be natural idiomatic Vietnamese.
  - `LangContext` (React context, default `"en"`).
  - `LangSetterContext` (separate context for the setter, so reading `lang`
    does not re-render setter-only consumers such as `LangToggle`).
  - `LangProvider` client component that:
    - Initialises `lang` state to `"en"` (no `localStorage` read at this point).
    - Reads `localStorage["lang"]` in a `useEffect` after mount, inside
      `try/catch`, and calls `setLang` if a valid value is found.
    - Sets `document.documentElement.lang` when the language changes.
    - Provides both `LangContext` and `LangSetterContext`.
    - Stabilises the setter with `useCallback`.
  - `useStrings()` hook that returns `STRINGS[useContext(LangContext)]`.
  - `useLangSetter()` hook that returns `useContext(LangSetterContext)`.

  The server render and first client render always produce English. The
  `useEffect` fires after hydration and switches to the stored language,
  preventing any server/client mismatch.

  **U10-bugfix additions:** Added `notBoxHeading` and `ritualLabels`
  (`specimenLives`, `risenOwnRed`, `githubPatched`, `resurrected`) to the
  `Strings` interface and both locales, so the ritual heading and not-box
  heading in the UI come from the string catalogue rather than being hardcoded.

  **U3/U13-copy-fix:** Replaced all EN hero strings (`heroH1`, `lede`, `subLine`,
  `steps[0–2]`, `notBox[0–3]`) with the U3/U13 approved spec text. Replaced VI
  equivalents with the approved Vietnamese copy. Updated `summaryLabels.broken`
  (`"hỏng"`), `summaryLabels.fixed` (`"đã sửa"`), `evidenceLabels.ownRed`
  (`"vẫn đỏ"`), and `ritualLabels.risenOwnRed`. Deleted `ritualLabels.resurrected`
  from both locales and from the `Strings` interface (unused; must never be shown
  per U2 §7). `components/Lab.tsx` fallback updated to remove the now-deleted key.

- [x] 5. **components/bits.tsx** — VI/EN toggle in TopBar — _Req U10_

  - `"use client"` directive present.
  - Deleted local `useLang()` hook and shadow `LangContext.Provider` re-provision.
  - `TopBar` reads `lang` via `useContext(LangContext)` and `setLang` via
    `useLangSetter()` — single source of truth is `LangProvider` in layout.
  - `LangToggle` is a flex sibling of `<nav>` inside `.topbar .wrap`,
    positioned between the wordmark and the nav (outside the scrolling nav).
    At 390 px the toggle is therefore always visible and cannot be pushed off-screen.
  - Added `<span class="wordmark-text">` around the text part of the wordmark
    so its font-size can be shrunk on mobile without affecting the sigil.

- [x] 6. **app/layout.tsx** — wrap root with `LangProvider` — _Req U10_

  - Import `LangProvider` from `lib/i18n.tsx`.
  - Wrap the `{children}` in `app/layout.tsx` with `<LangProvider>`.
  - No other change to layout.

- [x] 7. **app/page.tsx** — hero copy rewrite (U3, U13) — _Req U3, U13_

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

  **U10-bugfix:** Implemented as `components/HeroSection.tsx` (`"use client"`),
  which calls `useStrings()` for all hero strings including `notBoxHeading`.
  `app/page.tsx` remains a server component and imports `<HeroSection />`.

- [x] 8. **components/ExhumeClient.tsx** — honest loading + error messages (U5, U12) — _Req U5, U12_

  - Remove `STEPS`, `step` state, and the `setInterval` that advances `step`.
  - Add `elapsed` state (`number`, init `0`).
  - Add `status` state (`number | null`, init `null`).
  - Add `rawError` state (`string | null`, init `null`) to hold the original
    API error message.
  - In `useEffect`, after `setBundle(null)`, start
    `setInterval(() => setElapsed(s => s + 1), 1000)` and store its handle
    alongside the existing cleanup.
  - In the `.then` branch, when `!r.ok`: `setStatus(r.status)`;
    `setRawError(apiBody.error ?? null)`; `setError(nextStepFor(r.status))`.
  - Loading render: `"Fetching github.com/{repo} and checking every dependency
    against the npm registry… ({elapsed}s)"`.
  - Error render: show `{error}` (the mapped sentence from `nextStepFor`) as
    the main line; immediately below, if `rawError` is non-null, render it in
    `<small style={{ color: "var(--bone)", opacity: 0.5 }}>`. Keep the ECG
    flatline, `☠` sigil, and `/#specimens` link.
  - Keep the `alive` guard for `setBundle`/`setError` after navigation.

- [x] 9. **components/Lab.tsx** — summary strip, evidence banner, glossary hints, ritual heading (U1, U2, U6, U11) — _Req U1, U2, U6, U11_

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
  - Add `ritualHeading(bundle)` function (design.md §components/Lab.tsx) and use
    it in the Resurrect stage `<h3>` when `finished` is true:
    - source "specimen" → "The specimen lives."
    - source "risen" + ownTest.ok=false → "Risen under generated tests — its own
      tests are still red." in amber.
    - source "github" → "Patched — not verified here. Run the tests on your
      machine or in CI."
    - other risen → "Resurrected."
    Never render "lives", "alive", or "resurrected" for source "github" or for
    source "risen" with ownTest.ok=false.
  - Add `risenLabel` constant for inline status text elsewhere in `Lab()`.
  - Add `title="pulse: 0–100 health score"` to both `.lbl` divs in the pulse pair.
  - Add `title="specimen: a bundled legacy repo verified against the engine"` to
    the SYNTHETIC badge in `EvidenceBanner`.
  - Add `title="codemod: an automated code edit applied by the engine"` to the
    "fixed" span in `SummaryStrip`.

  **Bugfix (review):** The original implementation of `isOwnTestRed` used
  `(bundle as any).ownTest` because `ownTest` was absent from `LabBundle`.
  `risenBundle()` also did not copy the field through from `RisenRecord`.
  Fixed by: adding `ownTest` to `LabBundle` in `lib/specimens.ts`; passing it
  through in `lib/risen.ts`; extracting `isOwnTestRed`, `ritualHeading`, and
  `buildScriptLines` to `lib/lab-logic.ts` (typed, no `as any`); removing the
  duplicate local definitions from `components/Lab.tsx`. Covered by new test
  file `lib/risen-bundle.test.ts` (real receipts, 24 assertions).

- [x] 10. **app/globals.css** — new CSS classes — _Req U3, U13, U1, U2, U10_

  Add the classes listed in design.md §CSS:
  - `.steps-list` (counter-based numbered list). ✓
  - `.not-box` (amber-bordered disclaimer). ✓ (also added `max-width: 720px` and `.not-box-heading`)
  - `.summary-strip` (flex row, mono font). ✓
  - `.evidence-banner` (flex column, three rows). ✓
  - `.lang-toggle` (muted VI/EN buttons). ✓ (added with task 5; also added `@media (max-width: 639px)` block hiding `.nav-hide-mobile` links and `.badge-kiro`)

  **U10-bugfix:** Updated `@media (max-width: 639px)` block to add
  `.wordmark-text { font-size: 18px }`. Added `.wordmark-text { white-space: nowrap }`
  base rule. Toggle is outside nav so no `overflow-x` suppression needed for it.

  Respect existing design tokens; no new custom properties.

- [x] 11. **Verification**

  Run all checks and confirm they pass:
  ```
  npm test
  npm run typecheck
  npm run check:claims
  npx next build
  ```

  Initial verification: `npm test` 112/112 ✅, `typecheck` ✅, `check:claims` ✅, `next build` ✅

  Post-bugfix verification: `npm test` 134/134 ✅, `typecheck` ✅, `check:claims` ✅, `next build` ✅

  Post-U10 verification: `npm test` 134/134 ✅, `typecheck` ✅, `check:claims` ✅, `next build` ✅

  Post-U10-bugfix verification: `npm test` 206/206 ✅, `typecheck` ✅, `check:claims` ✅, `next build` ✅ (20/20 pages)

  Post-U3/U13-copy-fix verification: `npm test` 233/233 ✅, `typecheck` ✅, `check:claims` ok (31/12/2) ✅, `next build` ✅ (20/20 pages)
