// WHY: tickets and specs live in .scratch/, which git ignores, so a reference to one in a
// branch, commit or pull request points at nothing for anyone reading it on GitHub.
const PATTERNS = [
  /\.scratch\b/g,
  /\btickets?[ _#-]*\d+/gi,
  /\bissues\/\d+-/g,
  /\bspec\.md\b/g,
  /\bstep[ _-]?\d+\b/gi,
];

export const findInternalRefs = (text) =>
  text.split('\n').flatMap((line, i) =>
    PATTERNS.flatMap((pattern) => [...line.matchAll(pattern)])
      .sort((a, b) => a.index - b.index)
      .map((match) => ({ line: i + 1, message: `internal reference "${match[0]}"` }))
  );

export const findInternalRefsInBranch = (name) => findInternalRefs(name.replace(/[-_/]+/g, ' '));

export const checkPullRequest = ({ title, body, branch, commits }) => [
  ...findInternalRefs(title).map((f) => `PR title:${f.line} ${f.message}`),
  ...findInternalRefs(body).map((f) => `PR body:${f.line} ${f.message}`),
  ...findInternalRefsInBranch(branch).map((f) => `branch ${branch}: ${f.message}`),
  ...commits.flatMap(({ sha, message }) =>
    findInternalRefs(message).map((f) => `commit ${sha}:${f.line} ${f.message}`)
  ),
];
