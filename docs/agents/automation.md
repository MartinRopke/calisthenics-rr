# Automation guide

Where each rule of this project lives. A rule that a tool enforces cannot be forgotten, so every rule goes to the most deterministic place that can hold it. ADR 0014 records why.

## The order

Try each level in order and stop at the first one that can hold the rule:

1. **Permission.** Claude Code allow and deny rules in the versioned `.claude/settings.json`. Use it for what an agent may run, read or edit.
2. **Types or lint.** The TypeScript compiler (from step 2) and ESLint in `eslint.config.mjs`. Use it for rules about the shape of code.
3. **Test.** `node:test` in `test/`. Use it for behavior and for invariants of the data.
4. **Script.** An npm script or a custom check in `scripts/checks/`. Use it for rules about files that no linter covers, such as text in docs.
5. **Git hook and CI.** `.githooks/` and GitHub Actions. They run the same scripts as levels 2 to 4 at commit, push and pull request, so nothing skips them.
6. **Claude Code hook.** Hooks in `.claude/settings.json` with scripts in `.claude/hooks/`. Use it to give Claude feedback while it works, or to block a command before it runs.
7. **Text rule.** CLAUDE.md for what every task needs, `.claude/rules/` with `paths:` frontmatter for what only some files need. Use it when the rule needs judgment and no tool can check it.
8. **Skill.** A skill in `.claude/skills/` for a task that needs judgment over several steps. It calls scripts for the mechanical part.
9. **Agent.** A subagent or the agent runner, for work that needs its own context or runs without Martin.

## Where each kind of rule goes

Examples marked _planned_ are committed to in step 0 of the rearchitecture spec and do not exist yet. The ticket that adds one updates its row.

| Kind of rule                                   | Place                   | Example in this repo                                                                                                                                                                                                                        |
| ---------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What an agent may run, read or edit            | 1. Permission           | `permissions` in `.claude/settings.json` allow `npm run *`, `npm test`, `git status`, `git diff`, `git log`, `git add`, `git commit` and `npx playwright *`, and deny reading or editing `data/**`, `.env*` and `reference/**` and `git push --force`. `test/scripts/claude-settings.test.js` keeps them. Personal rules go in `.claude/settings.local.json`. |
| Shape and style of code                        | 2. Types or lint        | `no-var`, `prefer-const` and `eqeqeq` in `eslint.config.mjs` (ADR 0002).                                                                                                                                                                    |
| Behavior and invariants of the data            | 3. Test                 | "gives every level and warm-up item a valid video" in `test/unit/domain/logic.test.js`.                                                                                                                                                     |
| Formatting and text in versioned files         | 4. Script               | `npm run check` runs every step in `scripts/check-steps.mjs`: Prettier, ESLint, Knip, the tests and the custom checks in `scripts/checks/`, such as the glossary synonyms check. _Planned:_ the dash and English checks.                                                                                                                                             |
| Checks that must run before code is shared     | 5. Git hook and CI      | Today an unversioned `.git/hooks/pre-commit` runs lint, format check and unit tests. _Planned:_ `.githooks/pre-commit` runs `npm run check:fast`, `pre-push` runs `npm run check` and the e2e, and GitHub Actions runs both on every push. |
| Feedback to Claude while it edits, or blocking | 6. Claude Code hook     | _Planned:_ PreToolUse on Bash blocks `--no-verify`, `git push --force` and `git reset --hard`. PostToolUse on Edit and Write runs Prettier and `eslint --fix`.                                                                              |
| Rules that need judgment                       | 7. Text rule            | CLAUDE.md "Videos and content": execution cues paraphrase the r/bodyweightfitness wiki and never copy it. _Planned:_ moves to `.claude/rules/content.md`.                                                                                   |
| Tasks with judgment over several steps         | 8. Skill                | The `tdd`, `grilling` and `domain-modeling` skills. _Planned:_ `new-adr` and `verify-ui`.                                                                                                                                                   |
| Work that needs its own context or runs alone  | 9. Agent                | _Planned:_ the agent runner that runs the tickets in `.scratch/rearchitecture/issues/` (`.scratch/agent-runner/spec.md`).                                                                                                                   |

## Adding a new convention

- A new convention must try levels 1 to 6 before it becomes text. Write down in the pull request why each of them cannot hold it.
- When a tool starts checking a rule, the rule leaves CLAUDE.md and `.claude/rules/`. The text never repeats what a tool checks.
- Levels 2 to 6 call the same scripts. `npm run check` and `npm run check:fast` are the single entry point for git hooks, CI, Claude Code hooks and Martin.
- Claude's memory holds Martin's preferences and context, never project rules. A rule found in memory moves to its level here.
