import ts from 'typescript';
import type { Finding } from './text-check.ts';

// WHY: every text a screen shows comes from src/shared/dictionary.ts (ADR 0021), so a second
// language is one more dictionary. A component that writes a word itself, between its tags or as
// an accessible name, would stay in English.
const COMPONENT = /^src\/.+\.tsx$/;
const TEXT_PROPS = new Set(['aria-label', 'title', 'placeholder', 'alt']);
const LETTER = /\p{L}/u;

const isText = (node: ts.Node): boolean => {
  if (ts.isJsxText(node)) return LETTER.test(node.text);
  if (ts.isJsxAttribute(node))
    return (
      TEXT_PROPS.has(node.name.getText()) &&
      node.initializer !== undefined &&
      ts.isStringLiteral(node.initializer) &&
      LETTER.test(node.initializer.text)
    );
  if (ts.isJsxExpression(node) && ts.isJsxElement(node.parent))
    return (
      node.expression !== undefined &&
      ts.isStringLiteralLike(node.expression) &&
      LETTER.test(node.expression.text)
    );
  return false;
};

export const findUiText = (text: string, path: string): Finding[] => {
  if (!COMPONENT.test(path)) return [];
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const findings: Finding[] = [];
  const visit = (node: ts.Node): void => {
    if (isText(node)) {
      const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
      findings.push({ line: line + 1, message: 'UI text outside the dictionary' });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return findings;
};
