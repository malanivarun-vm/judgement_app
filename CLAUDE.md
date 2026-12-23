# judgement_app

State: mid-build. See vault `Judgement App/Sessions/` for session history; `Decisions.md` and `Learnings.md` for accumulated context. This file was created minimally by wrap-session on 2026-09-21 — run `builder-os-start` to fill in the rest if it hasn't been set up already.

## Corrections

- **This repo has no Jest.** The test suite is `node --import tsx --test` over `utils/__tests__/*.test.ts`. Those tests cannot import `react-native` (`theme.ts` imports `Platform`), so pure logic that needs testing must live in files with no RN imports, re-exported from the RN-facing module. Caught 2026-09-13: a plan brief asked for Jest tests; the actual runner is different and the plan had to route around the `react-native` import constraint.
- **`flex: 0` collapses a view on react-native-web.** It expands to a zero flex-basis, so stacked sections land on top of each other. Use `flexGrow: 0, flexShrink: 0, flexBasis: 'auto'` to mean "size to content". Caught 2026-11-16: the home Create and Join sections overlapped at phone widths; tsc, lint and tests were all green and only a rendered screenshot showed it.
- **Never write `{someString && <View/>}`.** An empty string renders as a text node inside a `<View>`, which logs an error on web and can throw on native. Use `{!!someString && ...}` or a ternary. Caught 2026-11-16 on the "Connecting" screen (`error` state).
- **Card widths are rounded to whole pixels by `PlayingCard`.** Any layout maths that fits N cards in a row must floor the card width first, or the last card wraps. Caught 2026-11-16 in `handLayout` (17 cards at 320 wide wrapped to a fourth row).
- **Total predictions never equal the number of rounds in a game.** The rules prevent it, so do not add an "exact" or "balanced" state to any UI that compares the two. Only "too many" and "to spare" exist. Caught 2026-11-16: I added an "Exact" verdict to the predictions strip and Varun removed it.
