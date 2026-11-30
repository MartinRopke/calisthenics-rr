# 0021 React screens replace the old shell one at a time and take their texts from a typed dictionary

Status: accepted

Amends [0018](0018-modules-named-after-the-domain-each-behind-an-index-file.md): the dictionary in `shared/` knows about workouts.

## Context

ADR 0016 chose React, but `src/app/app.js` and `src/app/views.js` still draw every screen from HTML strings. Rewriting them at once would leave the app broken for weeks and the e2e red. Each screen also hard codes its English texts, while profiles will bring a second language. The alternatives were a translation library (a new runtime package, with keys checked only at run time) and keeping the texts in the components until the profiles arrive (one more pass over every screen later).

## Decision

- The screens move to React one at a time (a strangler), in the order Settings, Progress, Today, exercise sheet, workout. While some tabs were still HTML strings, `app.js` gave the area of a converted screen to a React root and unmounted it when another tab opened. Once the three tabs are React, one root on `#app` draws the open tab and the tab bar. Since the exercise sheet, the same root draws the open sheet into `#sheet` through a portal (`src/app/Sheets.tsx`), so `app.js` only draws the workout between them. `src/app/ScreenRoot.tsx` mounts it. The workout was the last screen: since then the same root also draws the workout into `#overlay` and the toast into `#toast`, `src/app/main.tsx` is the entry point, `src/app/shell.ts` holds what `app.js` did (saving, the draft, the sounds, what the buttons of a confirmation do) and the hooks in `src/app/browser.ts` run the workout tick, the wake lock and the browser events. `app.js` and `views.js` are gone.
- A screen lives in the module it belongs to, such as the Progress screen in `history/`, and a component shared by several screens, such as the bar chart, in the leftmost module that has what it needs. A module cannot import `app/`, so such a screen takes what it shows from the store as props, through a thin component in `app/` (`src/app/ProgressScreen.tsx`) that reads it with `useAppState`.
- React reads the one app store of ADR 0019 through `useSyncExternalStore`: `AppStoreProvider` and `useAppState` in `src/app/AppStore.tsx`. The store also holds where the history is saved (`sync`), so the Settings screen redraws when it changes.
- The shell plays the sounds a workout event returns in the same call that sends the event (`send` in `src/app/shell.ts`), not in a hook that reads them from the store after the render. iOS lets sound start only inside the user's tap, and an effect runs after it. A field of the store would also keep only the sounds of the last event when two events land before one render, such as a tap and a tick, and Strict Mode runs effects twice in development. The timer, the wake lock and the browser events are hooks in `src/app/browser.ts`; the sound is the one exception.
- What belongs to the shell (`app.js`, now `src/app/shell.ts`: saving a change to the history, the toast, the speaker, the workout, what the buttons of a confirmation do) reaches a screen as a small shell object in its props, such as `SettingsShell` in `src/app/Settings.tsx`.
- Texts live in `src/shared/dictionary.ts`: one object per language, `en` for now, grouped by screen. A text with a number is a function. The type of `en` is `Dictionary`, so a second language that misses a key does not compile. Components read it with `useText()` from `src/shared/Text.tsx`. It sits in `shared/`, the leftmost module, even though its texts know about exercises and workouts, because the screens of `exercises/` and `workout/` will read it too. This is the one exception to the rule of ADR 0018 that `shared/` stays generic.
- Component tests use React Testing Library in jsdom, in the `components` project of `vitest.config.mjs` (`test/unit/**/*.test.tsx`), with the 200 ms budget of a unit test.
- `.tsx` files get `eslint-plugin-react-hooks` (exhaustive dependencies as an error) and `eslint-plugin-jsx-a11y`.

## Consequences

- Each converted screen deletes its builder from `views.js`, its handlers from `app.js` and its HTML string tests. `app.js` and `views.js` go away after the workout screen.
- A converted screen keeps the markup and class names of `style.css`, so the visual baselines still matched. They were removed once the workout, the last screen, matched them (ADR 0022).
- The old shell must never redraw the area a React root owns. Since the Today screen, `app.js` no longer draws `#app` at all, and since the exercise sheet it no longer draws `#sheet`.
- Whether a draft waits to be resumed lives in the app store (`hasDraft`), since the Today screen cannot read the browser storage on each draw. The shell reports it when it saves or clears the draft, and checks again on start, on returning to the app or to Today, and when another browser tab changes the storage, since an old draft expires on its own.
- Profiles add a provider for the dictionary of the profile's language. The screens keep calling `useText()`. The few texts the shell writes itself, its toasts, read `en` directly and must move to the chosen language with it. A check (`scripts/checks/ui-text.ts`) fails on text written in a component instead of the dictionary.
- At first the index of `shared/` exported `useText`, so a pure file that imported `shared/` reached React through it. ADR 0023 moved the components and hooks of every module to its `ui.ts`.
- `eslint-plugin-jsx-a11y` declares ESLint 9 as its highest peer. An `overrides` entry in `package.json` lets it install with ESLint 10, and its rules run unchanged.
