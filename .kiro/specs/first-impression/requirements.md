# Requirements — First impression (honest numbers, honest status)

## Introduction

A judge or developer lands on the homepage and understands what RepoNecromancer
does, what it has verified, and what it hasn't — within ten seconds. The lab
surfaces three honest numbers before any tab is opened. The loading screen
drops fake progress steps. Errors tell users what to do next. A VI/EN toggle
makes the copy accessible to Vietnamese readers.

The goal is a ten-second clock: anyone who reads the hero copy, glances at the
three-number strip, and reads the evidence banner should leave with a correct
mental model, never inflated by a "resurrected" label pasted over unverified
work.

---

## Requirement U3 — Hero copy (app/page.tsx)

**User story:** As a first-time visitor, I want the headline and description to
tell me plainly what the tool does, what it costs me, and what it honestly
cannot guarantee, so I form an accurate expectation before I paste a URL.

#### Acceptance criteria

1. THE SYSTEM SHALL render `<h1>` text "Old repo won't run on modern Node?" with the
   words "modern Node" wrapped in `<em>`.
2. THE SYSTEM SHALL render a lede paragraph: "Paste the link — in a minute you'll
   see what broke and what we can fix, and we'll say plainly what we haven't
   verified."
3. THE SYSTEM SHALL render a sub-line in a small, muted style: "Read-only: we don't
   run your code on our servers or push anything to GitHub. Review every change
   before you download."
4. THE SYSTEM SHALL keep the eyebrow text "Resurrection lab · online".
5. THE SYSTEM SHALL label the submit button "⚡ Analyze".
6. THE SYSTEM SHALL render three numbered steps below the form:
   - Step 1: "Paste a repo link"
   - Step 2: "See three numbers: what broke · what we fixed · what's left for
     you, plus how well it's proven"
   - Step 3: "Download the patch, or hand it to your coding agent"
7. THE SYSTEM SHALL apply a `title` attribute of "pulse: 0–100 health score"
   wherever the word "pulse" appears as a UI label (not in body prose) on the
   homepage.
8. THE SYSTEM SHALL apply a `title` attribute of "codemod: an automated code
   edit applied by the engine" wherever the word "codemod" appears as a UI
   label on the homepage.
9. THE SYSTEM SHALL apply a `title` attribute of "specimen: a bundled legacy
   repo verified against the engine" wherever the word "specimen" appears as a
   UI label (not in list headings or prose) on the homepage.

## Requirement U13 — "This is not…" disclaimer box

**User story:** As a sceptical visitor, I want a compact list of things the
tool does not do, so I can decide quickly whether it fits my situation.

#### Acceptance criteria

1. THE SYSTEM SHALL render a visually distinct box beneath the three numbered
   steps containing exactly four bullets:
   - "Doesn't run your code on our servers"
   - "Never pushes to GitHub"
   - "Won't promise 'green' — only what we patched and what's proven"
   - "JavaScript / Node.js only for now"
2. THE SYSTEM SHALL style the box in a muted, non-alarming way (amber border is
   acceptable; it must not look like an error).
3. WHEN the page is rendered in Vietnamese (U10) EACH bullet SHALL be translated
   naturally; word-for-word translation is not acceptable.

## Requirement U1 — Summary strip (components/Lab.tsx)

**User story:** As a user who has just loaded a lab page, I want to see three
numbers at a glance — what broke, what the engine fixed, and what still needs a
human — before I read any tab, so I can decide in seconds whether to proceed.

#### Acceptance criteria

1. THE SYSTEM SHALL render the summary strip for every bundle source
   ("specimen", "github", "risen"), placed immediately before the stage tabs
   (`div.stages`).
2. THE SYSTEM SHALL display three numbers:
   - **N broken** = `report.code` entries where `severity` is "fatal" or
     "critical" and `rule !== "callback-to-promise"`, plus `report.deps`
     entries where `status` is "dead" or "deprecated". N broken MUST equal the
     count shown in the "breaking call sites" vital card in the Diagnose stage
     (components/Lab.tsx line 120: `report.code.filter(c => (c.severity ===
     "fatal" || c.severity === "critical") && c.rule !== "callback-to-promise")`)
     plus the dead/deprecated dep count.
   - **M fixed** = `report.code` entries where `fixed === true`, plus
     `report.deps` entries where `action.type` is "remove" or "replace".
   - **K need you** = `report.code` entries where `severity` is "fatal" or
     "critical", `fixed === false`, and `rule !== "callback-to-promise"`.
3. THE SYSTEM SHALL derive these numbers from a pure function
   `summarize(report: NecropsyReport): Summary` exported from `lib/summary.ts`
   with no side effects.
4. THE SYSTEM SHALL apply a `title` attribute of "codemod: an automated code
   edit applied by the engine" to the word "fixed" in the strip.
5. WHEN K > 0 THE SYSTEM SHALL style "K need you" with the amber (`--amber`)
   colour to signal that human action is required.
6. The unit tests for `summarize` SHALL assert the same call-site count as the
   Lab's "breaking call sites" vital card (components/Lab.tsx line 120) for
   three presets:
   - crypt-keeper-cli: `summarize(report).broken` equals 12 + dead/deprecated dep count.
   - ghost-todo-api: `summarize(report).broken` equals 18 + dead/deprecated dep count.
   - bower-zombie-widget: `summarize(report).broken` equals 6 + dead/deprecated dep count.
   The code-entry portion of `broken` is
   `report.code.filter(c => (c.severity === "fatal" || c.severity === "critical") && c.rule !== "callback-to-promise").length`
   — the same severity filter used by the vital card.

## Requirement U2 — Evidence banner (components/Lab.tsx)

**User story:** As a user evaluating results, I want to know exactly which
checks actually ran, so I never mistake a generated-test pass for a real
run of the repo's own test suite.

#### Acceptance criteria

1. THE SYSTEM SHALL render the evidence banner immediately below the summary
   strip, containing exactly three rows.
2. Row 1 "Static analysis" SHALL always show status "ran live" in green
   (`--ecto`).
3. Row 2 "Generated tests":
   - source "github": status "not run here; run them on your machine or in CI"
     in amber (`--amber`).
   - source "specimen": status "ran in CI on Node 22 — synthetic specimen" in
     green, with a "SYNTHETIC" badge; a `title` attribute SHALL read "specimen:
     a bundled legacy repo verified against the engine".
   - source "risen": status "ran in GitHub Actions on Node 22" in green, with
     a link to `bundle.ciRunUrl` when it is not null.
4. Row 3 "The repo's own tests":
   - source "risen" and `ownTest.ok === true`: status "pass" in green.
   - source "risen" and `ownTest.ok === false`: status "still red" in red
     (`--blood`).
   - all other sources: status "not run" in grey (muted).
5. THE SYSTEM SHALL derive row statuses from a pure function
   `evidenceLevels(bundle: LabBundle): EvidenceLevels` exported from
   `lib/summary.ts` with no side effects. `EvidenceLevels` is a tuple of three
   `{ label: string; status: string; colour: "green" | "amber" | "red" | "grey"; tag?: string; href?: string }`
   objects.
6. The post-ritual heading and status label in the Resurrect stage SHALL follow
   these rules, enforced by per-source logic, never a single fallback string:
   - source "specimen": render "The specimen lives." (verified in CI; synthetic).
   - source "risen" with `ownTest.ok === false`: render "Risen under generated
     tests — its own tests are still red." Use amber (`--amber`), not green.
   - source "github": render "Patched — not verified here. Run the tests on
     your machine or in CI."
7. THE SYSTEM SHALL NOT render the words "lives", "alive", or "resurrected" as
   a status label for source "github", nor for source "risen" when
   `ownTest.ok === false`. File names such as `<name>-resurrected.zip` are
   exempt from this rule.
8. WHEN `bundle.source === "risen"` AND `ownTest.ok === false` THE SYSTEM SHALL
   use the phrase "risen under generated tests" wherever a status label would
   otherwise say "resurrected" or "alive" elsewhere in the Lab component.
9. WHEN `bundle.source === "risen"` AND `ownTest.ok === false` the "risen under
   generated tests" text SHALL be visually distinguished (amber, not green)
   wherever a status label would otherwise say "resurrected" or "alive".

## Requirement U5 — Honest loading state (components/ExhumeClient.tsx)

**User story:** As a user waiting for analysis, I want to see one honest
message rather than a fake step counter that doesn't reflect what the server
is actually doing.

#### Acceptance criteria

1. THE SYSTEM SHALL remove the `STEPS` array and the `setInterval` that
   advances through it.
2. WHILE the fetch is in progress THE SYSTEM SHALL show exactly one line:
   "Fetching github.com/<repo> and checking every dependency against the npm
   registry…" where `<repo>` is the value of the `?repo=` query parameter.
3. THE SYSTEM SHALL show an elapsed-seconds counter, updated every second with
   `setInterval(fn, 1000)`, rendered as "(Ns)" appended to the status line.
4. THE SYSTEM SHALL clear the elapsed-seconds interval in the same `useEffect`
   cleanup that clears other resources, so no interval leaks after navigation.

## Requirement U12 — Actionable error messages (components/ExhumeClient.tsx)

**User story:** As a user who gets an error, I want one sentence that tells me
what went wrong and what I should try next, with the original server message
available for debugging.

#### Acceptance criteria

1. THE SYSTEM SHALL preserve the HTTP status code from the API response through
   to the error-display branch.
2. THE SYSTEM SHALL map each known status to one sentence via a pure function
   `nextStepFor(status: number): string` exported from `lib/errors.ts`:
   - 400 → "Check the format: paste owner/name or a full github.com URL."
   - 404 → "Not found or private — check the spelling, or make the repo public."
   - 422 → "No package.json at the root — we only raise JavaScript / Node.js
     projects for now."
   - 429 → "GitHub rate limit — open a verified specimen or run the CLI."
   - 413 → "Too large for the web lab — use the CLI instead."
   - any other status → "Something went wrong — try again, or open a verified
     specimen."
3. THE SYSTEM SHALL display the sentence from `nextStepFor` as the primary
   error text (the main visible line).
4. THE SYSTEM SHALL display the original API error message underneath the
   primary sentence, in small muted text, so it is available for debugging
   without dominating the UI.
5. THE SYSTEM SHALL retain the ECG flatline and the link to `/#specimens`.

## Requirement U11 — Glossary hints

**User story:** As a first-time visitor unfamiliar with the vocabulary, I want
inline glossary hints for domain terms so I don't have to leave the page to
understand them.

#### Acceptance criteria

1. WHEREVER the word "pulse" appears as a UI label in `components/Lab.tsx` THE
   SYSTEM SHALL add `title="pulse: 0–100 health score"` to its containing
   element.
2. WHEREVER the word "codemod" appears as a UI label in `components/Lab.tsx`
   THE SYSTEM SHALL add `title="codemod: an automated code edit applied by the
   engine"` to its containing element.
3. WHEREVER the word "specimen" appears as a UI label in `components/Lab.tsx`
   THE SYSTEM SHALL add `title="specimen: a bundled legacy repo verified
   against the engine"` to its containing element.
4. Homepage glossary hints are covered by U3 acceptance criteria 7–9.

## Requirement U10 — VI/EN language toggle

**User story:** As a Vietnamese reader, I want to switch the interface to
Vietnamese so I can evaluate the tool in my first language.

#### Acceptance criteria

1. THE SYSTEM SHALL render a "VI | EN" toggle in `TopBar` (components/bits.tsx).
2. WHEN the user clicks "VI" THE SYSTEM SHALL set the page language to `vi`,
   set `document.documentElement.lang = "vi"`, store `"vi"` in
   `localStorage["lang"]`, and re-render all strings covered by this feature
   in Vietnamese.
3. WHEN the user clicks "EN" THE SYSTEM SHALL set the page language to `en`,
   set `document.documentElement.lang = "en"`, store `"en"` in
   `localStorage["lang"]`, and re-render all strings covered by this feature
   in English.
4. THE SYSTEM SHALL read the initial language from `localStorage["lang"]`
   inside a `useEffect` (after mount), not during the initial render or in a
   `useState` initialiser. The server render and the first client render SHALL
   both produce English (`"en"`); the language switches to the stored value
   only after hydration, in the effect, so there is no server/client mismatch.
   The `try/catch` SHALL cover both the read and any subsequent write.
5. THE SYSTEM SHALL cover the following strings in `lib/i18n.ts`: hero h1,
   lede, sub-line, three steps, "This is not…" heading (`notBoxHeading`) and
   four bullets, "⚡ Analyze" button label, evidence banner row labels, summary
   strip labels, and ritual heading strings (`ritualLabels`: `specimenLives`,
   `risenOwnRed`, `githubPatched`, `resurrected`). The ritual labels are
   required because the `ritualHeading()` helper previously hardcoded English;
   without them clicking VI would still show English in the Resurrect stage
   heading. Existing strings outside this feature are out of scope.
6. Vietnamese copy SHALL be natural idiomatic Vietnamese; word-for-word
   translation from English is not acceptable.
7. THE SYSTEM SHALL NOT throw or crash if `localStorage` is unavailable (SSR,
   private browsing); the `try/catch` SHALL cover both read and write.
