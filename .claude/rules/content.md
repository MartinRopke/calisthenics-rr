---
paths:
  - 'src/exercises/catalog.ts'
  - 'src/exercises/videos.ts'
  - 'src/programs/rr.ts'
  - 'src/app/**'
  - 'src/index.html'
  - 'src/style.css'
---

# Content and screens

## Videos

- The key in `src/exercises/videos.ts` is the level id, or `w.<id>` for a warmup item.
- To replace a video, find the new one on YouTube and confirm it allows embedding: `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=ID&format=json` answers 200. Then fill in `id`, `t` (title) and `c` (channel).

## Wiki texts

- The execution cues paraphrase the r/bodyweightfitness wiki in our own words. The repository is public, so text, GIFs and images from the wiki stay out of it.

## Visible text

- Short sentences. Buttons use imperative verbs ("Set done", "Skip").
- Exercise names follow the guide (Pull-up, Hinge, Copenhagen plank).
- An exercise that needs equipment shows "Needs: ..." with the dumbbell icon (`Equipment.tsx` in `src/exercises/`, Lucide, ISC license; a sheet shows it as a chip) and the options from the level's `equip` field in `src/exercises/catalog.ts`. A level without equipment leaves `equip` empty and shows nothing.

## Screens

- Screens move to React one at a time (ADR 0021). A React screen takes every text from `src/shared/dictionary.ts` through `useText()`. The sheets are React too, and a video box is `Video` or `VideoChoice` in `src/exercises/Video.tsx`. Only the workout is not converted yet: HTML strings built in `src/app/app.js` with helpers from `src/app/views.js`.
- Every screen works at any window size on the Mac and at 390 px wide, with touch targets of at least 44 px. `src/style.css` carries the light and dark theme.
