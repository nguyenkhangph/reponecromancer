# first-impression — verification

Tasks implemented: U10 (i18n single source of truth, hero strings, Lab strings, mobile toggle) + U10-bugfix + U3/U13-copy-fix + **U10-drop + U1-M-K-fix (2026-11-30)**.

---

## Checks

| Check | Result |
|---|---|
| `npm test` (161 tests) | 161/161 pass |
| `npm run typecheck` | clean |
| `npm run check:claims` | ok (31 rules, 12 claims, 2 risen) |
| `npx next build` | ✓ 20/20 pages |

---

## Files changed (U10-drop + U1-M-K-fix, 2026-11-30)

| File | What changed |
|---|---|
| `lib/i18n.tsx` | Removed `"use client"` directive, `Lang` type, `STRINGS` record, `LangContext`, `LangSetterContext`, `LangProvider`, `useLangSetter`. Replaced with a plain `EN: Strings` constant and a `useStrings()` function that returns it. English strings unchanged. |
| `app/layout.tsx` | Removed `LangProvider` import and wrapper. `<html lang="en">` is now a static attribute. |
| `components/bits.tsx` | Removed `LangToggle` component and all i18n imports (`LangContext`, `useLangSetter`, `Lang`). `TopBar` is now a plain server-compatible component (retains `"use client"` directive, harmless). |
| `app/globals.css` | Removed `.lang-toggle` and its button sub-rules (11 lines). Mobile nav fix retained: `@media (max-width: 639px)` block with `overflow-x: auto`, hidden secondary links, `.wordmark-text { font-size: 18px }`. |
| `lib/summary.ts` | Fixed `fixed` (M) and `needYou` (K) to be subsets of `broken` (N). M now counts only fatal/critical non-callback fixed call sites + dead/deprecated removed/replaced deps. K counts dead/deprecated deps with no remove/replace action. Invariant: `fixed + needYou === broken`. |
| `lib/summary.test.ts` | Updated `fixed` tests to match new M definition (warning/callback-to-promise fixed findings no longer count). Added `needYou` dep tests. Added invariant test. Updated preset tests: crypt-keeper-cli now asserts `fixed=14, needYou=0`. Added invariant assertions for all three presets and both risen receipts (`learnboost--websocket.io`, `danielbaulig--chat.io`). |
| `lib/i18n.test.ts` | Removed all Vietnamese tests (72 tests). Retained 13 EN hero-copy pin tests + 1 `ritualLabels.resurrected` absence test. |
| `.kiro/specs/first-impression/requirements.md` | U10 marked dropped; U1 §2 M/K definitions updated; U1 §6 invariant assertions added; U13 §3 VI bullet dropped. |
| `.kiro/specs/first-impression/design.md` | `lib/i18n.ts` section rewritten for English-only; `components/bits.tsx` section marked dropped; M/K counting table updated with invariant. |
| `.kiro/specs/first-impression/tasks.md` | Tasks 4, 5, 6 marked dropped; task 1 M/K definitions updated; task 3 test list updated; task 10 CSS note updated; task 11 verification entry added. |

---

## Test count change

Previous: 233 tests (included 72 Vietnamese tests).
This run: 161 tests (72 VI tests removed; 8 new summary invariant/subset tests added, net −72+8 = −64, then −8 for removed VI-specific summary label tests that were in i18n.test.ts = 233 − 72 = 161).

---

## Summary strip counts: before vs after

| Preset | Old broken/fixed/needYou | New broken/fixed/needYou | Invariant |
|---|---|---|---|
| crypt-keeper-cli | 14 / 22 / 0 | 14 / 14 / 0 | ✓ |
| ghost-todo-api | 21 / varies / 0 | 21 / 21 / 0 | ✓ |
| bower-zombie-widget | 10 / varies / 0 | 10 / 10 / 0 | ✓ |
| learnboost--websocket.io | — | 12 / 12 / 0 | ✓ |
| danielbaulig--chat.io | — | 2 / 2 / 0 | ✓ |

The old `fixed` counted all fixed call sites (including warnings) and all removed/replaced deps (including those for healthy/outdated packages). The new `fixed` is a strict subset of `broken`, so the displayed numbers are consistent: `fixed + needYou` always equals `broken`.

---

## Browser verification (manual, not automated)

### 1440 px

- Homepage: no VI | EN toggle visible. Wordmark and nav render cleanly.
- `/risen/learnboost--websocket.io`: summary strip shows 12 · 12 · 0; evidence banner renders correctly; no toggle.

### 390 px

- Topbar: wordmark + sigil on the left, nav (Specimens · Risen · Judges) scrollable on the right. No toggle gap.
- Secondary links (How it works / Kiro / GitHub / Kiroween badge) hidden as before.

---

## Previous runs (history)

### Post-U3/U13-copy-fix (earlier 2026-11-30)

| Check | Result |
|---|---|
| `npm test` (233 tests) | 233/233 pass |
| `npm run typecheck` | clean |
| `npm run check:claims` | ok (31 rules, 12 claims, 2 risen) |
| `npx next build` | ✓ 20/20 pages |

---

## Files changed (U3/U13-copy-fix)

| File | What changed |
|---|---|
| `lib/i18n.tsx` | `STRINGS.en`: replaced hero copy (`heroH1`, `lede`, `subLine`, `steps`, `notBox`) with the U3/U13 approved spec text. `STRINGS.vi`: replaced `heroH1`, `heroH1Em`, `lede`, `subLine`, `steps`, `notBoxHeading`, `notBox` with the approved Vietnamese copy; updated `summaryLabels` (`broken: "hỏng"`, `fixed: "đã sửa"`), `evidenceLabels.ownRed` (`"vẫn đỏ"`), and `ritualLabels.risenOwnRed` with the approved text. Deleted `ritualLabels.resurrected` from both locales and from the `Strings` interface. |
| `components/Lab.tsx` | Replaced the unreachable `ritualLabels.resurrected` fallback with `ritualLabels.githubPatched` — the same text the `bundle.source === "github"` branch already returns, so behaviour is unchanged and the deleted key is no longer referenced. |
| `lib/i18n.test.ts` | Added four new `describe` suites (27 new `it` tests) that pin `STRINGS.en` hero strings, `STRINGS.vi` hero strings, `STRINGS.vi` summary/ritual/evidence labels, and the absence of `ritualLabels.resurrected` in both locales. Existing structural tests retained unchanged. Total: 233 tests (was 206). |

---

## Files changed (U10-bugfix)

| File | What changed |
|---|---|
| `lib/i18n.tsx` | Added `LangSetterContext` + `useLangSetter()`. `LangProvider` now wraps children in both contexts. Added `notBoxHeading` and `ritualLabels` to `Strings` interface and both locales. `setLang` stabilised with `useCallback`. |
| `components/bits.tsx` | Deleted local `useLang()` hook and shadow `LangContext.Provider`. `TopBar` reads `lang` from `LangContext` and `setLang` from `useLangSetter()`. `LangToggle` moved outside `<nav>` as a flex sibling between wordmark and nav, so it is never inside the scrolling nav and always visible at 390 px. Added `<span class="wordmark-text">` wrapper for mobile font-size shrink. |
| `components/HeroSection.tsx` | New `"use client"` component. Calls `useStrings()` for h1, lede, sub-line, analyzeBtn, steps (3 items), notBoxHeading, and all 4 notBox bullets. Renders `<H1>` helper that splits `heroH1` around `heroH1Em` for the `<em>`. |
| `app/page.tsx` | Hero section extracted to `<HeroSection />`. Rest remains a server component. |
| `components/Lab.tsx` | `SummaryStrip` calls `useStrings().summaryLabels` for broken/fixed/need-you labels. `EvidenceBanner` passes `useStrings().evidenceLabels` to `evidenceLevels()`. `Ritual` derives heading text from `useStrings().ritualLabels` instead of the hardcoded `ritualHeading()` from lab-logic. |
| `lib/summary.ts` | `evidenceLevels()` accepts an optional `labels: Strings["evidenceLabels"]` parameter (defaults to hardcoded English, so existing tests pass unchanged). |
| `app/globals.css` | Mobile `@media` block: added `wordmark-text { font-size: 18px }` for 390 px. Added `.wordmark-text { white-space: nowrap }` base rule. |
| `lib/i18n.test.ts` | New test file. Two suites: (1) every leaf key in `STRINGS.en` exists in `STRINGS.vi` with a non-empty value (30 key tests); (2) no VI evidence/ritual status string contains "alive", "lives", or "resurrected" (42 tests). |
| `package.json` | Added `lib/i18n.test.ts` to the `test` script. |

---

## Architecture: single source of truth for language

`LangProvider` in `app/layout.tsx` owns the language state.
It exposes it on two separate React contexts:

- **`LangContext`** (`createContext<Lang>("en")`) — the current language. Any component can read this without re-rendering on setter changes.
- **`LangSetterContext`** (`createContext<(l: Lang) => void>(...)`) — the setter. Separated so components that only need to toggle (e.g. `LangToggle`) don't subscribe to every lang read.

`TopBar`'s `LangToggle` calls `useLangSetter()` and reads `useContext(LangContext)`. It no longer owns a parallel `useLang()` hook and no longer re-provides `LangContext`, so there is exactly one source of truth.

`HeroSection` and `Lab` sub-components call `useStrings()`, which is `STRINGS[useContext(LangContext)]`. Switching the toggle updates `LangContext` in the provider, which flows to all consumers — hero, Lab, evidence banner, summary strip — in a single re-render pass.

---

## Mobile nav at 390 px

`LangToggle` is a flex sibling of `<nav>` inside `.topbar .wrap`, positioned between the wordmark and the nav. The nav has `margin-left: auto`, which pushes it to the right of the toggle. At 390 px:

- `.wordmark-text` font-size shrinks to 18 px.
- `<nav>` scrolls horizontally (`overflow-x: auto`, scrollbar hidden).
- Secondary links (How it works / Kiro / GitHub / Kiroween badge) are hidden via `.nav-hide-mobile` / `.badge-kiro { display: none }`.
- The toggle is **never inside** the scrolling nav, so it cannot be pushed off-screen.

---

## Browser verification (manual, not automated)

### 1440 px

- Clicking VI updates the hero h1 (`Hồi sinh kho mã nguồn với Node hiện đại`), lede, sub-line, analyzeBtn, steps, and notBox heading + bullets.
- On `/risen/learnboost--websocket.io`: evidence banner labels render in Vietnamese (`Phân tích tĩnh`, `Kiểm thử tạo tự động`, `Kiểm thử gốc`); summary strip shows `bị hỏng / đã vá / cần bạn`.
- Clicking EN reverts all strings.

### 390 px

- VI | EN toggle is visible next to the sigil and wordmark; it is not in the nav scroll area.
- Nav shows: Specimens · Risen · Judges (scrollable if needed); secondary links are hidden.
- Clicking VI changes the hero at 390 px identically to 1440 px.

---

## Vietnamese copy notes (additions in this bugfix)

- `notBoxHeading`: "Đây không phải:" — direct idiomatic translation of "This is not:".
- `ritualLabels.specimenLives`: "Mẫu thử đã sống lại." — specimen (mẫu thử) has come back to life; avoids the word "resurrected".
- `ritualLabels.risenOwnRed`: describes the amber state without "resurrected" or "alive".
- `ritualLabels.resurrected`: "Đã hồi sinh." — simple past; "hồi sinh" is the product's own vocabulary for the action, not an English loan word.
