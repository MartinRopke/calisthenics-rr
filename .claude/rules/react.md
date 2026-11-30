---
paths:
  - 'src/**/*.tsx'
  - 'test/**/*.test.tsx'
---

# React screens

The screens move from `views.js` to React one at a time (ADR 0021). ESLint checks the hooks and the accessibility rules, so this file holds only what needs judgment.

- A component reads the app store with `useAppState()` (`src/app/AppStore.tsx`) and keeps no copy of it in `useState`. Local state is only for what the store does not care about, such as an open panel or the picked bar of a chart.
- A screen lives in the module it belongs to (the Progress screen in `history/`) and gets the store's values as props from a thin component in `app/` (`ProgressScreen.tsx`), since a module cannot import `app/`.
- Every visible text, accessible name and toast comes from `src/shared/dictionary.ts` through `useText()`. A text with a number is a function in the dictionary, never a string built in the component.
- A change to the history is a function of `history/` passed to the shell (`shell.change((data) => toggleSetting(data, 'hasBar'))`). The component decides nothing a module could decide.
- Until the redesign, a converted screen keeps the markup, class names and inline styles of the `views.js` builder it replaces, so the visual baselines match unchanged.
- Each control has a role and an accessible name of its own, so the e2e and React Testing Library find it by name rather than by its order on the page.
- What still lives in `app.js` (saving, the toast, sounds, the workout and what the buttons of a confirmation do) reaches the screen as a shell object in its props. Do not import `app.js` or touch the DOM outside the component's own tree.
