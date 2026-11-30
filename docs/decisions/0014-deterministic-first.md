# 0014 Deterministic first: where each rule lives

Status: accepted

## Context

Most of the project's rules live as prose in CLAUDE.md: no dashes in prose, English only, modern JavaScript, run lint and tests before committing. Agents follow prose most of the time, not every time, and a long CLAUDE.md dilutes the rules that do need judgment. The only enforcement today is ESLint, the unit tests and an unversioned pre-commit hook that a fresh clone does not have. The rearchitecture brings more agents working in parallel, so a rule that depends on being remembered will be broken.

## Decision

- Every rule goes to the most deterministic place that can hold it, in this order: permission, types or lint, test, script, git hook and CI, Claude Code hook, text rule (CLAUDE.md or `.claude/rules/`), skill, agent.
- `docs/agents/automation.md` holds the order and a table that maps each kind of rule to its place. CLAUDE.md links it.
- A new convention must try levels 1 to 6 before it becomes text.
- A rule that a tool checks leaves the text.
- Claude's memory holds preferences and context, never project rules.
- Git hooks, CI, Claude Code hooks and Martin run the same check scripts, so a check has one definition. `npm run check` and `npm run check:fast` define "ok" for the tree, the commit message goes through the same text checks, and the e2e runs on top in CI. No hook runs on push: CI is the only full gate ([0022](0022-every-screen-is-react-so-the-visual-comparison-and-the-pre-push-hook-go-and-ci-is-the-only-full-gate.md)).

## Consequences

- Breaking a checked rule fails at once, with the same result for Martin, for CI and for every agent.
- CLAUDE.md shrinks to an index, and the text rules left are the ones that need judgment.
- Each new check is code to write and test. Custom checks and Claude Code hook scripts get their own unit tests.
- Step 0 of the rearchitecture builds the planned levels (permissions, checks, versioned git hooks, CI, Claude Code hooks, rules and skills) following the guide.
