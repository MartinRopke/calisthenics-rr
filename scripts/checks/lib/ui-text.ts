import ts from 'typescript';
import type { Finding } from './text-check.ts';

// WHY: every text a screen shows comes from src/shared/dictionary.ts (ADR 0021), so a second
// language is one more dictionary. A component that writes a word itself, between its tags or in
// a prop, or a toast the shell writes itself, would stay in English.
const COMPONENT = /^src\/.+\.tsx$/;
const SHELL = /^src\/app\/.+\.tsx?$/;
const LETTER = /\p{L}/u;

// WHY: these props are names the user reads, so any word in them is text.
const TEXT_PROPS = new Set(['aria-label', 'title', 'placeholder', 'alt']);
// WHY: these props hold names for the code, the CSS or the browser, never text on screen.
const CODE_PROPS = new Set([
  'className',
  'id',
  'key',
  'href',
  'src',
  'rel',
  'target',
  'role',
  'type',
  'loading',
  'allow',
  'htmlFor',
  'name',
  'lang',
  'd',
  'points',
  'viewBox',
  'transform',
  'fill',
  'stroke',
  'xmlns',
]);
const isCodeProp = (name: string): boolean =>
  CODE_PROPS.has(name) || name.startsWith('data-') || /(Id|Key|Class|ClassName)$/.test(name);

// WHY: the shell's calls and fields that put a text on screen: a toast and the browser's dialogs.
const TEXT_CALLS = new Set(['toast', 'alert', 'confirm', 'prompt']);
const TEXT_FIELDS = new Set(['text', 'title', 'label', 'message']);

// WHY: a prop of a component may carry a code value ("home", "pushup.dia", "middle"). A text
// shows itself as words: a space between them or a capital first letter. A URL or a path is code.
const URL = /^(?:[a-z]+:|\/|#|\.)/;
const looksLikeText = (s: string): boolean => {
  const text = s.trim();
  if (!LETTER.test(text) || URL.test(text)) return false;
  return /\s/.test(text) || /^\p{Lu}/u.test(text);
};

const literalText = (node: ts.Node): string | null => {
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isTemplateExpression(node))
    return node.head.text + node.templateSpans.map((s) => s.literal.text).join(' ');
  return null;
};

// WHY: the strings an expression may end up as: itself, either branch of a condition, or a side
// of `&&`, `||` and `??`.
const shownStrings = (node: ts.Expression): ts.Expression[] => {
  if (ts.isParenthesizedExpression(node)) return shownStrings(node.expression);
  if (ts.isConditionalExpression(node))
    return [...shownStrings(node.whenTrue), ...shownStrings(node.whenFalse)];
  if (ts.isBinaryExpression(node)) {
    const op = node.operatorToken.kind;
    if (
      op === ts.SyntaxKind.AmpersandAmpersandToken ||
      op === ts.SyntaxKind.BarBarToken ||
      op === ts.SyntaxKind.QuestionQuestionToken
    )
      return [...shownStrings(node.left), ...shownStrings(node.right)];
  }
  return literalText(node) === null ? [] : [node];
};

const propRule = (name: string): ((s: string) => boolean) | null => {
  if (TEXT_PROPS.has(name)) return (s) => LETTER.test(s);
  if (isCodeProp(name)) return null;
  return looksLikeText;
};

// WHY: the nodes of a component that hold text written in place.
const jsxText = (node: ts.Node): ts.Node[] => {
  if (ts.isJsxText(node)) return LETTER.test(node.text) ? [node] : [];
  if (ts.isJsxAttribute(node)) {
    const rule = propRule(node.name.getText());
    const value = node.initializer;
    if (!rule || !value) return [];
    if (ts.isStringLiteral(value)) return rule(value.text) ? [node] : [];
    if (ts.isJsxExpression(value) && value.expression)
      return shownStrings(value.expression).filter((s) => rule(literalText(s) ?? ''));
    return [];
  }
  if (
    ts.isJsxExpression(node) &&
    node.expression &&
    (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))
  )
    return shownStrings(node.expression).filter((s) => LETTER.test(literalText(s) ?? ''));
  return [];
};

const calleeName = (call: ts.CallExpression): string => {
  const callee = call.expression;
  if (ts.isIdentifier(callee)) return callee.text;
  if (ts.isPropertyAccessExpression(callee)) return callee.name.text;
  return '';
};

// WHY: the nodes of the shell that hold a toast or a dialog text written in place.
const shellText = (node: ts.Node): ts.Node[] => {
  const shown = (e: ts.Expression) =>
    shownStrings(e).filter((s) => LETTER.test(literalText(s) ?? ''));
  if (ts.isCallExpression(node) && TEXT_CALLS.has(calleeName(node)))
    return node.arguments.flatMap(shown);
  if (
    ts.isPropertyAssignment(node) &&
    ts.isIdentifier(node.name) &&
    TEXT_FIELDS.has(node.name.text)
  )
    return shown(node.initializer);
  return [];
};

export const findUiText = (text: string, path: string): Finding[] => {
  const component = COMPONENT.test(path);
  const shell = SHELL.test(path);
  if (!component && !shell) return [];
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const findings: Finding[] = [];
  const visit = (node: ts.Node): void => {
    const found = [...(component ? jsxText(node) : []), ...(shell ? shellText(node) : [])];
    for (const hit of found) {
      const { line } = source.getLineAndCharacterOfPosition(hit.getStart(source));
      findings.push({ line: line + 1, message: 'UI text outside the dictionary' });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return findings;
};
