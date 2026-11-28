---
name: new-adr
description: Record a structural decision as a new ADR in docs/decisions/. Use when a change alters the architecture, layout, tooling or a product rule, or when asked to write an ADR.
argument-hint: '[decision title]'
---

# New ADR

An ADR records one decision for a reader who arrives later and wonders why the code is this way. The script does the bookkeeping; you write the reasoning.

## Steps

1. **Read the neighbours.** Skim `docs/decisions/README.md` and open the ADRs the decision touches. If an existing ADR already holds it, edit that one and stop here. Done when you know which ADRs the new one builds on or replaces.
2. **Title.** One sentence that states the decision itself, not the topic: "Targets depend only on hitting them", not "Targets". Done when the title alone tells a reader what was chosen.
3. **Create the file.** Run `npm run new-adr "<title>"`. It prints the new file's path, and it adds the entry to both `docs/decisions/README.md` and the README "Decisions" list. Done when the path is printed.
4. **Fill the three sections** in the printed file:
   - **Context**: the forces at play and what was wrong or missing before. Name the alternatives that were on the table.
   - **Decision**: bullets in the present tense, each one checkable in the code ("`storage.js` exposes `load` and `save`").
   - **Consequences**: what gets easier, what gets harder, and what a later change must respect.
   - Done when every section has content, and every file, function or command the ADR names exists under that name.
5. **Link it.** If the decision supersedes an earlier ADR, add a line to the old one pointing to the new number. Point to the ADR from the doc that owns the rule (README, `docs/agents/automation.md`, a `.claude/rules/` file) when that doc explains the same thing.
6. **Commit with the change.** The ADR goes in the same commit as the code it describes. Run `npm run check:fast`; it checks dashes, English and glossary words in the new text.

## Style

Short sentences, plain English, the words from `GLOSSARY.md`. Match the length of the existing ADRs: one screen.
