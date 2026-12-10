---
name: verify-ui
description: Screenshot the running app at 390 px and desktop width, in light and dark, and inspect the result. Use after changing anything under src/ that shows on screen, or when asked how a screen looks.
argument-hint: '[screen name]'
---

# Verify UI

Tests prove behavior; only a look proves layout. This skill takes the look and makes you read it like a reviewer.

## Steps

1. **Pick the screen.** Find the buttons that reach the screen you changed, by their accessible names in `src/shared/dictionary.ts`. The home screen needs no clicks.
2. **Shoot.** Run

   ```sh
   npm run verify-ui -- --name <screen> --click '<selector>' --click '<selector>'
   ```

   `--name` (lower case letters, digits, hyphens) names the files, and each `--click` is a Playwright selector clicked in order, for example `'role=button[name="Settings"s]'` or `'role=button[name="Start workout"s]'`. The script starts `server/main.ts` on a free port with an empty temporary history, so `data/` is never touched. It prints four paths in `shots/` (390 px and 1280 px, light and dark) and, indented under a path, any page error. Each shot is one viewport, the part a user sees without scrolling. Done when four paths are printed.

3. **Look at every shot** with the Read tool. Check each against this list:
   - Nothing overflows sideways or clips at 390 px. Text wraps; no horizontal scroll.
   - Touch targets look at least 44 px tall at 390 px.
   - Both themes have readable contrast; no element keeps a light color in dark mode.
   - The fixed tab bar covers no button you need.
   - Visible text follows `.claude/rules/content.md`: short sentences, imperative buttons, guide names.
   - Done when every shot has passed every item, or you have a list of what failed.
4. **Report or fix.** A printed page error is a bug: fix it first. Fix what failed and shoot again. A layout rule about what a person uses (a covered button, a screen that scrolls) goes into `test/e2e/layout.e2e.js` as a test, so the next change cannot break it. Spacing, alignment and other looks stay a matter of these shots (ADR 0024). Tell Martin the paths of the final shots.
