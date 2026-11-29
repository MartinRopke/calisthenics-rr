import {
  findInternalRefs,
  findInternalRefsInBranch,
} from '../../../scripts/checks/lib/internal-refs.mjs';

const OPERATORS = ['&&', '||', ';;', ';', '|', '&', '\n', '(', ')'];
const REDIRECT = /^(\d*|&)>>?$/;

const REDIRECT_AT = /^(&)?>(>)?(&(?:\d+|-))?(&)?/;

// WHY: 2>&1 and >&- duplicate or close a descriptor and write no file, so they give no
// redirect and their digits must not become an argument of the command.
const readRedirect = (text, fd) => {
  const [match, both, append, duplicate] = REDIRECT_AT.exec(text);
  const op = duplicate ? null : `${both ? '&' : fd}>${append ?? ''}`;
  return { op, length: match.length };
};

const HEREDOC_AT = /^<<(-?)[ \t]*(?:'([^']*)'|"([^"]*)"|([^\s;&|<>()]+))/;

const readHeredocBody = (command, start, { delimiter, stripTabs }) => {
  const lines = [];
  let i = start;
  while (i < command.length) {
    const end = command.indexOf('\n', i);
    const stop = end === -1 ? command.length : end;
    const line = command.slice(i, stop);
    i = stop + 1;
    if ((stripTabs ? line.replace(/^\t+/, '') : line) === delimiter) break;
    lines.push(line);
  }
  return { body: lines.join('\n'), next: i };
};

// WHY: a heredoc body is the input of its command, not shell code, so text such as a PR body
// that mentions a push must not be checked as one. The body is kept so a shell fed by it can be.
const tokenize = (command) => {
  const tokens = [];
  const pending = [];
  let current = null;
  const push = () => {
    if (current !== null) tokens.push({ word: current });
    current = null;
  };
  for (let i = 0; i < command.length; i++) {
    const ch = command[i];
    const heredoc = command.startsWith('<<<', i) ? null : HEREDOC_AT.exec(command.slice(i));
    if (heredoc) {
      push();
      const [match, dash, single, double, bare] = heredoc;
      const token = { heredoc: '' };
      tokens.push(token);
      pending.push({ token, delimiter: single ?? double ?? bare ?? '', stripTabs: dash === '-' });
      i += match.length - 1;
    } else if (ch === '\n' && pending.length > 0) {
      push();
      tokens.push({ op: '\n' });
      let next = i + 1;
      for (const doc of pending.splice(0)) {
        const read = readHeredocBody(command, next, doc);
        doc.token.heredoc = read.body;
        next = read.next;
      }
      i = next - 1;
    } else if (ch === "'") {
      const end = command.indexOf("'", i + 1);
      const stop = end === -1 ? command.length : end;
      current = (current ?? '') + command.slice(i + 1, stop);
      i = stop;
    } else if (ch === '"') {
      let text = '';
      i++;
      while (i < command.length && command[i] !== '"') {
        if (command[i] === '\\' && i + 1 < command.length) i++;
        text += command[i];
        i++;
      }
      current = (current ?? '') + text;
    } else if (ch === '\\') {
      current = (current ?? '') + (command[i + 1] ?? '');
      i++;
    } else if (ch === ' ' || ch === '\t') {
      push();
    } else if (ch === '>' || command.startsWith('&>', i)) {
      const fd = /^\d+$/.test(current ?? '') ? current : '';
      if (fd) current = null;
      push();
      const { op, length } = readRedirect(command.slice(i), fd);
      if (op) tokens.push({ op });
      i += length - 1;
    } else {
      const op = OPERATORS.find((o) => command.startsWith(o, i));
      if (op) {
        push();
        tokens.push({ op });
        i += op.length - 1;
      } else {
        current = (current ?? '') + ch;
      }
    }
  }
  push();
  return tokens;
};

const splitCommands = (tokens) => {
  const commands = [{ words: [], redirects: [], heredocs: [] }];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const last = commands[commands.length - 1];
    if (token.heredoc !== undefined) {
      last.heredocs.push(token.heredoc);
    } else if (token.op && REDIRECT.test(token.op)) {
      const target = tokens[i + 1];
      if (target?.word !== undefined) last.redirects.push(target.word);
      i++;
    } else if (token.op) {
      commands.push({ words: [], redirects: [], heredocs: [] });
    } else {
      last.words.push(token.word);
    }
  }
  return commands.filter((c) => c.words.length > 0 || c.redirects.length > 0);
};

const WRAPPERS = new Set(['env', 'command', 'nohup', 'time', 'exec', 'sudo', 'xargs']);

const stripWrappers = (words) => {
  let rest = words;
  while (rest.length > 0 && (/^\w+=/.test(rest[0]) || WRAPPERS.has(rest[0]))) {
    rest = rest.slice(1);
  }
  return rest;
};

const PROTECTED = [
  {
    dir: 'data',
    why: 'data/ holds the workout history (data/treino.json and its backup). Change it only through the app or ask Martin.',
  },
  {
    dir: 'reference',
    why: 'reference/ holds the original pages Martin saved for personal use. Only Martin changes it.',
  },
  {
    dir: 'node_modules',
    why: 'node_modules/ is managed by npm. Change package.json and run npm install or npm ci instead.',
  },
];

const protectedArea = (path, project) => {
  let rel = path;
  if (project && rel.startsWith(`${project}/`)) rel = rel.slice(project.length + 1);
  rel = rel.replace(/^(\.\/)+/, '');
  return PROTECTED.find(({ dir }) => rel === dir || rel.startsWith(`${dir}/`));
};

const WRITES_EVERY_ARG = new Set([
  'rm',
  'rmdir',
  'mv',
  'touch',
  'mkdir',
  'tee',
  'truncate',
  'chmod',
  'chown',
  'unlink',
  'shred',
]);
const WRITES_LAST_ARG = new Set(['cp', 'ln', 'rsync', 'install', 'scp']);

const writeTargets = (words, redirects) => {
  const [name, ...args] = words;
  const paths = args.filter((a) => !a.startsWith('-'));
  const targets = [...redirects];
  if (WRITES_EVERY_ARG.has(name)) targets.push(...paths);
  if (WRITES_LAST_ARG.has(name) && paths.length > 0) targets.push(paths[paths.length - 1]);
  if ((name === 'sed' || name === 'perl') && args.some((a) => /^-[a-zA-Z]*i/.test(a))) {
    targets.push(...paths);
  }
  if (name === 'dd')
    targets.push(...args.filter((a) => a.startsWith('of=')).map((a) => a.slice(3)));
  return targets;
};

const GIT_OPTIONS_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace']);

const parseGit = (words) => {
  const config = [];
  let i = 1;
  while (i < words.length && words[i].startsWith('-')) {
    if (words[i] === '-c') config.push(words[i + 1] ?? '');
    if (words[i].startsWith('--config-env')) config.push(words[i]);
    i += GIT_OPTIONS_WITH_VALUE.has(words[i]) ? 2 : 1;
  }
  return { config, subcommand: words[i], args: words.slice(i + 1) };
};

const shortFlags = (args) =>
  args.filter((a) => /^-[a-zA-Z]+$/.test(a)).flatMap((a) => [...a.slice(1)]);

const SKIP_HOOKS =
  'Git hooks run the project checks (npm run check:fast before commit, npm run check before push). Fix what they report instead of skipping them.';
const FORCE_PUSH =
  'A force push rewrites published history and can destroy commits. Push normally, or use --force-with-lease on your own named branch (never main).';
const RESET_HARD =
  'git reset --hard throws away uncommitted work for good. Commit or make a WIP commit first, or use git restore on specific files.';

const MAIN_BRANCHES = /(^|[:/])(main|master)$/;

const checkPush = (args) => {
  const flags = shortFlags(args);
  if (args.includes('--force') || flags.includes('f') || args.includes('--mirror'))
    return FORCE_PUSH;
  const positional = args.filter((a) => !a.startsWith('-'));
  const refspecs = positional.slice(1);
  if (refspecs.some((r) => r.startsWith('+'))) return FORCE_PUSH;
  const withLease = args.some(
    (a) => a.startsWith('--force-with-lease') || a === '--force-if-includes'
  );
  if (withLease && (refspecs.length === 0 || refspecs.some((r) => MAIN_BRANCHES.test(r)))) {
    return FORCE_PUSH;
  }
  return null;
};

const HOOKED_SUBCOMMANDS = new Set(['commit', 'push', 'merge', 'pull', 'rebase', 'am']);

const INTERNAL =
  'Tickets live in .scratch/, which git ignores, so nobody on GitHub can follow the reference. Name branches, commits and pull requests after the change.';

const internalReason = (findings) =>
  findings.length > 0 ? `Found ${findings[0].message}. ${INTERNAL}` : null;

const valueAfter = (args, flags) => {
  const at = args.findIndex((a) => flags.includes(a));
  return at === -1 ? undefined : args[at + 1];
};

const BRANCH_LIST_OR_DELETE =
  /^-(-delete|-list|-show-current|-unset-upstream|-set-upstream-to.*|[dDlra]+)$/;

const newBranchNames = (subcommand, args) => {
  if (subcommand === 'switch')
    return [valueAfter(args, ['-c', '-C', '--create', '--force-create'])];
  if (subcommand === 'checkout') return [valueAfter(args, ['-b', '-B'])];
  if (subcommand === 'worktree' && args[0] === 'add') return [valueAfter(args, ['-b', '-B'])];
  if (subcommand === 'branch' && !args.some((a) => BRANCH_LIST_OR_DELETE.test(a))) {
    return args.filter((a) => !a.startsWith('-'));
  }
  return [];
};

const checkBranchNames = (subcommand, args) =>
  internalReason(
    newBranchNames(subcommand, args)
      .filter(Boolean)
      .flatMap((name) => findInternalRefsInBranch(name))
  );

const checkGit = (words) => {
  const { config, subcommand, args } = parseGit(words);
  if (config.some((c) => /hookspath/i.test(c))) return SKIP_HOOKS;
  if (HOOKED_SUBCOMMANDS.has(subcommand) && args.includes('--no-verify')) return SKIP_HOOKS;
  if (subcommand === 'commit' && shortFlags(args).includes('n')) return SKIP_HOOKS;
  if (subcommand === 'push') return checkPush(args);
  if (subcommand === 'reset' && args.includes('--hard')) return RESET_HARD;
  return checkBranchNames(subcommand, args);
};

const BODY_FILE = ['--body-file', '-F'];

const checkPullRequestText = (args, heredocs, readFile) => {
  const bodyFile = valueAfter(args, BODY_FILE);
  const fileText = bodyFile && bodyFile !== '-' ? (readFile?.(bodyFile) ?? '') : '';
  return internalReason(findInternalRefs([...args, ...heredocs, fileText].join('\n')));
};

const SHELLS = new Set(['sh', 'bash', 'zsh', 'dash']);

const checkOne = ({ words: raw, redirects, heredocs }, project, depth, readFile) => {
  const words = stripWrappers(raw);
  const [name, ...args] = words;
  if (depth < 3 && SHELLS.has(name)) {
    const script = args[args.indexOf('-c') + 1];
    if (args.includes('-c') && script) return checkScript(script, project, depth + 1, readFile);
    for (const body of heredocs) {
      const reason = checkScript(body, project, depth + 1, readFile);
      if (reason) return reason;
    }
  }
  if (depth < 3 && name === 'eval')
    return checkScript(args.join(' '), project, depth + 1, readFile);
  if (name === 'git') {
    const reason = checkGit(words);
    if (reason) return reason;
  }
  if (name === 'gh' && args[0] === 'pr' && ['create', 'edit'].includes(args[1] ?? '')) {
    const reason = checkPullRequestText(args.slice(2), heredocs, readFile);
    if (reason) return reason;
  }
  const area = writeTargets(words, redirects)
    .map((path) => protectedArea(path, project))
    .find(Boolean);
  return area ? `Writing into ${area.dir}/ is blocked. ${area.why}` : null;
};

const checkScript = (script, project, depth, readFile) => {
  for (const command of splitCommands(tokenize(script))) {
    const reason = checkOne(command, project, depth, readFile);
    if (reason) return reason;
  }
  return null;
};

export const guardCommand = (command, project, { readFile } = {}) => {
  const reason = checkScript(command ?? '', project, 0, readFile);
  return reason ? { blocked: true, reason } : { blocked: false };
};
