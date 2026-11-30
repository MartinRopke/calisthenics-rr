# 0021 React screens replace the old shell one at a time and take their texts from a typed dictionary

Status: accepted

## Context

ADR 0016 chose React, but `src/app/app.js` and `src/app/views.js` still draw every screen from HTML strings. Rewriting them at once would leave the app broken for weeks and the e2e red. Each screen also hard codes its English texts, while profiles will bring a second language. The alternatives were a translation library (a new runtime package, with keys checked only at run time) and keeping the texts in the components until the profiles arrive (one more pass over every screen later).

## Decision

- The screens move to React one at a time (a strangler), in the order Settings, Progress, Today, exercise sheet, workout. `app.js` gives the area of a converted screen to a React root and unmounts it when another tab opens. `src/app/SettingsRoot.tsx` mounts the first one.
- React reads the one app store of ADR 0019 through `useSyncExternalStore`: `AppStoreProvider` and `useAppState` in `src/app/AppStore.tsx`. The store also holds where the history is saved (`sync`), so the Settings screen redraws when it changes.
- What still belongs to `app.js` (saving a change to the history, the toast, the speaker, the confirmation sheet) reaches a screen as a small shell object in its props, such as `SettingsShell` in `src/app/Settings.tsx`.
- Texts live in `src/shared/dictionary.ts`: one object per language, `en` for now, grouped by screen. A text with a number is a function. The type of `en` is `Dictionary`, so a second language that misses a key does not compile. Components read it with `useText()` from `src/shared/Text.tsx`.
- Component tests use React Testing Library in jsdom, in the `components` project of `vitest.config.mjs` (`test/unit/**/*.test.tsx`), with the 200 ms budget of a unit test.
- `.tsx` files get `eslint-plugin-react-hooks` (exhaustive dependencies as an error) and `eslint-plugin-jsx-a11y`.

## Consequences

- Each converted screen deletes its builder from `views.js`, its handlers from `app.js` and its HTML string tests. `app.js` and `views.js` go away after the workout screen.
- A converted screen keeps the markup and class names of `style.css`, so the visual baselines still match.
- The old shell must never redraw the area a React root owns. `render` in `app.js` returns early while Settings is mounted.
- Profiles add a provider for the dictionary of the profile's language. The screens keep calling `useText()`.
- `eslint-plugin-jsx-a11y` declares ESLint 9 as its highest peer. An `overrides` entry in `package.json` lets it install with ESLint 10, and its rules run unchanged.
