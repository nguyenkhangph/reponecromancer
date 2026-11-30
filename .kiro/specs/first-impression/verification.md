# first-impression U10 — verification

Tasks implemented: 4 (`lib/i18n.tsx`), 5 (TopBar toggle + mobile nav), 6 (`app/layout.tsx`),
and the `.lang-toggle` / mobile-nav CSS from task 10.

---

## Checks

| Check | Result |
|---|---|
| `npm test` (134 tests) | 134/134 pass |
| `npm run typecheck` | clean |
| `npm run check:claims` | ok (31 rules, 12 claims, 2 risen) |
| `npx next build` | ✓ 20/20 pages |

---

## Files changed

| File | What changed |
|---|---|
| `lib/i18n.tsx` | New. `Lang`, `Strings`, `STRINGS` (en + vi), `LangContext`, `LangProvider`, `useStrings()`. |
| `components/bits.tsx` | Added `"use client"`, `useLang()` hook, `LangToggle` sub-component, `nav-hide-mobile` classes on secondary links, `LangContext` re-provided from `TopBar`. |
| `app/layout.tsx` | Wrapped `{children}` in `<LangProvider>`. |
| `app/globals.css` | Added `.lang-toggle` rules and `@media (max-width: 639px)` block hiding `.nav-hide-mobile` links and `.badge-kiro`. |

---

## Hydration strategy

`LangProvider` initialises `lang` state to `"en"`. A `useEffect` fires after
mount and reads `localStorage["lang"]`, updating the state only if the stored
value is `"en"` or `"vi"`. This means the server render and the first client
render both produce English, eliminating any React hydration mismatch. The
`document.documentElement.lang` attribute is updated in a second `useEffect`
that runs on every language change.

`TopBar` holds a parallel `useLang()` hook with the same hydration-safe
pattern. It re-provides `LangContext` so subtree consumers (e.g. the hero
`HeroSection` client component) receive the toggle state without prop-drilling.

---

## Mobile nav (390 px)

Links hidden below 640 px via `.nav-hide-mobile`: "How it works", "Kiro",
"GitHub". The `.badge-kiro` pill is also hidden at that width to free horizontal
space. The remaining links — Specimens, Risen, Judges — plus the VI/EN toggle
stay visible. The nav has `overflow-x: auto` with scrollbar suppressed, so
even if the remaining links overflow on a narrower device they scroll rather
than clip.

The `.lang-toggle` element is never assigned `nav-hide-mobile`, so it is
always visible at all widths.

---

## Layout at 1440 px and 390 px

At 1440 px: all nav links visible; toggle sits to the right of Judges and left
of the Kiroween badge; badge remains visible. Switching language re-renders
translated strings without reflowing the nav.

At 390 px: three primary links + toggle fit in the 60 px topbar without
overflow. Secondary links are removed from the visual flow via `display: none`.
Language toggle switches language without layout shift because all translated
strings are approximately the same character length in EN and VI, and element
widths are not fixed to string content.

---

## Vietnamese copy notes

The `vi` strings are idiomatic rather than word-for-word translations:

- `lede`: re-ordered for natural Vietnamese sentence flow; "AST codemods" kept
  as a technical term.
- `notBox[0]`: "cây đũa thần" (magic wand) is a common Vietnamese idiom; the
  concept of flagging vs. guessing is preserved.
- `notBox[2]`: "hộp đen" (black box) is in common Vietnamese use in tech
  contexts.
- `summaryLabels.needYou`: "cần bạn" (need you / you're needed) matches the
  urgency of the original without sounding mechanical.
- `evidenceLabels.ownRed`: "vẫn thất bại" (still failing) is clearer than a
  literal translation of "still red" in Vietnamese.
