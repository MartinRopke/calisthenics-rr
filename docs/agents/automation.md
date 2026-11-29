# Automation guide

Where each rule of this project lives. A rule that a tool enforces cannot be forgotten, so every rule goes to the most deterministic place that can hold it. ADR 0014 records why.

## The order

Try each level in order and stop at the first one that can hold the rule:

1. **Permission.** Claude Code allow and deny rules in the versioned `.claude/settings.json`. Use it for what an agent may run, read or edit.
2. **Types or lint.** The TypeScript compiler (`tsconfig.json`) and ESLint in `eslint.config.mjs`. Use it for rules about the shape of code.
3. **Test.** Vitest and `@playwright/test` in `test/`. Use it for behavior and for invariants of the data.
4. **Script.** An npm script or a custom check in `scripts/checks/`. Use it for rules about files that no linter covers, such as text in docs.
5. **Git hook and CI.** `.githooks/` and GitHub Actions. They run the same scripts as levels 2 to 4 (plus the e2e at push and in CI) at commit, push and pull request, so nothing skips them.
6. **Claude Code hook.** Hooks in `.claude/settings.json` with scripts in `.claude/hooks/`. Use it to give Claude feedback while it works, or to block a command before it runs.
7. **Text rule.** CLAUDE.md for what every task needs, `.claude/rules/` with `paths:` frontmatter for what only some files need. Use it when the rule needs judgment and no tool can check it.
8. **Skill.** A skill in `.claude/skills/` for a task that needs judgment over several steps. It calls scripts for the mechanical part.
9. **Agent.** A subagent, for work that needs its own context or runs without Martin.

## Where each kind of rule goes

Examples marked _planned_ are committed to in the rearchitecture spec and do not exist yet. The ticket that adds one updates its row.

| Kind of rule                                   | Place                   | Example in this repo                                                                                                                                                                                                                        |
| ---------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What an agent may run, read or edit            | 1. Permission           | `permissions` in `.claude/settings.json` allow `npm run *`, `npm test`, `git status`, `git diff`, `git log`, `git add`, `git commit` and `npx playwright *`, and deny reading or editing `data/**`, `.env*` and `reference/**` and `git push --force`. `test/scripts/claude-settings.test.js` keeps them. Personal rules go in `.claude/settings.local.json`. |
| Shape and style of code                        | 2. Types or lint        | `no-var`, `prefer-const`, `eqeqeq` and arrow functions only in `eslint.config.mjs` (ADR 0002). For `.ts` and `.tsx`: the strict flags in `tsconfig.json` (`npm run typecheck`) and typescript-eslint `strictTypeChecked` with no `any`, no `as` except `as const` and no non-null assertion (ADR 0016), kept by `test/scripts/eslint-typescript.test.js`. The local rules in `scripts/eslint/` allow only `WHY:` comments and reject `.only` or a skip without a reason.                                                                                                                                                                    |
| Behavior and invariants of the data            | 3. Test                 | "gives every level and warm-up item a valid video" in `test/unit/domain/logic.test.js`.                                                                                                                                                     |
| Formatting and text in versioned files | 4. Script | `npm run check` runs every step in `scripts/check-steps.mjs`: Prettier, ESLint, TypeScript, Knip, the tests and the custom checks in `scripts/checks/`: glossary synonyms, dashes, English and the runtime dependency allowlist (`scripts/checks/dependencies.mjs`, with the allowed names in `scripts/checks/lib/dependencies.mjs`; a new name needs Martin's approval). A proper name that trips the English check goes on `ALLOWED_PHRASES` in `scripts/checks/lib/english.mjs`. |
| Checks that must run before code is shared     | 5. Git hook and CI      | `.githooks/`, enabled by the `prepare` script (`scripts/install-hooks.mjs`): `pre-commit` runs `npm run check:fast`, `commit-msg` runs the dash, English and internal reference checks on the message, `pre-push` runs `npm run check` and the e2e. `test/scripts/git-hooks.test.js` keeps them. GitHub Actions (`.github/workflows/ci.yml`, job `check`) runs `npm ci`, `npm run check` and the e2e on every pull request and every push to `main`, and branch protection on `main` requires it. `.github/dependabot.yml` opens weekly update pull requests for npm and GitHub Actions. `.github/workflows/pr-text.yml` (job `references`) runs `scripts/checks/internal-refs.mjs --pull-request` on the title, body, branch and every commit of each pull request, and reruns when the text is edited. `test/scripts/ci-workflow.test.js` keeps both workflows. |
| Feedback to Claude while it edits, or blocking | 6. Claude Code hook     | `hooks` in `.claude/settings.json` run the scripts in `.claude/hooks/`: `guard-bash.mjs` blocks force pushes, skipped git hooks, `git reset --hard`, writes into `data/`, `reference/` and `node_modules/`, and pull requests or new branches that name a ticket, a step or `.scratch/`, `format-edited.mjs` runs Prettier and `eslint --fix` after each edit (JavaScript and TypeScript), and `check-on-stop.mjs` runs `npm run check:fast` before Claude ends a turn that changed files. See "Claude Code hooks" below. |
| Rules that need judgment                       | 7. Text rule            | `.claude/rules/content.md`: execution cues paraphrase the r/bodyweightfitness wiki in our own words. The `paths:` frontmatter loads it only when Claude opens a matching file. CLAUDE.md keeps the product rules and what every task needs.                                                                                   |
| Tasks with judgment over several steps         | 8. Skill                | `.claude/skills/new-adr/` and `.claude/skills/verify-ui/`. The skill guides the judgment (what the ADR says, what to look for in a screenshot) and calls `npm run new-adr` and `npm run verify-ui` for the mechanics. The scripts are `scripts/new-adr.mjs` and `scripts/verify-ui.mjs`, with pure parts in `scripts/lib/` tested in `test/scripts/`. The plugin skills `tdd`, `grilling` and `domain-modeling` also apply.                                                                                                                                                   |
| Work that needs its own context or runs alone  | 9. Agent                | `/mattpocock-skills:implement-spec` runs a spec's tickets with one implementer subagent per ticket, each in its own worktree, and opens one pull request for the run. |

## Claude Code hooks

Each script reads the hook input as JSON on stdin. To block or to send feedback it prints the reason on stderr and exits with code 2, which every event reads the same way. The decisions live in pure functions in `.claude/hooks/lib/`, tested in `test/scripts/hook-*.test.js` together with tests that run each script with sample input.

- **PreToolUse on Bash** (`guard-bash.mjs`). It parses the command (quotes, `&&`, `;`, pipes, redirects (descriptor copies such as `2>&1` write no file), heredocs (the body is data unless it feeds a shell such as `bash <<EOF`), `VAR=x` and `env` prefixes, `bash -c` and `eval`) and blocks `--no-verify` on the git commands that run hooks (`commit`, `push`, `merge`, `pull`, `rebase`, `am`), `git commit -n` and `-c core.hooksPath=...`, every force push (`--force`, `-f` inside a flag cluster, `+ref`, `--mirror`, and git options such as `-C .` before `push`), `git reset --hard`, pull requests whose title, body or `--body-file` name a ticket, a step or `.scratch/` (`gh pr create` and `gh pr edit`), new branches named after a ticket or a step (`git switch -c`, `git checkout -b`, `git branch`, `git worktree add -b`), and writes into `data/`, `reference/` and `node_modules/` (redirects, `rm`, `mv`, `touch`, `mkdir`, `tee`, `sed -i`, the target of `cp`, and more). `--force-with-lease` is allowed only with an explicit refspec that is not `main` or `master`, because it refuses to overwrite commits it has not seen and a rebased ticket branch needs it. It overlaps the deny rules on purpose. It does not follow `cd` into a protected folder or variables that expand to one.
- **PostToolUse on Edit and Write** (`format-edited.mjs`). Prettier writes the edited file and `eslint --fix` runs on JavaScript and TypeScript files. Files outside the project and files the two tools ignore are left alone. What ESLint cannot fix goes back to Claude.
- **UserPromptSubmit and Stop** (`turn-start.mjs`, `check-on-stop.mjs`). When a turn begins, a fingerprint of the tree (HEAD, `git status`, the diff against HEAD and the content of untracked files) is written to a temp file named after the session id. At Stop the fingerprint is computed again, and only when it differs does `npm run check:fast` run. On failure Claude must continue and fix it. When `stop_hook_active` is set, Claude is already continuing because of this hook, so it may stop. A failing check can never loop. With no fingerprint (for example in a session that began before the hooks existed) the check runs.

## Text rules

CLAUDE.md loads in every session, so it keeps only what every task needs: what the project is, the commands, where things are, this guide, the product rules and the known pending items. A convention that only some files need goes to `.claude/rules/`, which holds one file per area:

- `domain.md` for `src/domain/` and its unit tests.
- `server.md` for `server.mjs`, `src/storage/` and their tests.
- `tests.md` for everything under `test/`.
- `content.md` for videos, wiki texts, visible text and screens.

Each file starts with YAML frontmatter whose `paths` key is a list of quoted globs relative to the repo root (`"src/domain/**"`, braces such as `"src/*.{ts,tsx}"` work). Claude Code loads the rule when Claude reads, edits or writes a matching file. A rule file without `paths` loads in every session like CLAUDE.md, so every file here has one. `paths` is the only key Claude Code reads.

## Adding a new convention

- A new convention must try levels 1 to 6 before it becomes text. Write down in the pull request why each of them cannot hold it.
- When a tool starts checking a rule, the rule leaves CLAUDE.md and `.claude/rules/`. The text never repeats what a tool checks.
- Levels 2 to 6 call the same scripts. `npm run check` and `npm run check:fast` define "ok" for the tree: `pre-commit` and the Stop hook run `check:fast` (the Stop hook calls `scripts/check.mjs fast` directly), `pre-push` and CI run `check`. `commit-msg` runs the same check scripts in `scripts/checks/` on the message. The e2e (`npm run test:e2e`) runs on top of `check` at push and in CI. A new check goes in `scripts/check-steps.mjs`, so every one of them picks it up.
- Claude's memory holds Martin's preferences and context, never project rules. A rule found in memory moves to its level here.
