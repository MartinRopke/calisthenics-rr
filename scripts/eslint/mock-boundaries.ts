import type { Rule } from 'eslint';

type CallExpression = Parameters<NonNullable<Rule.RuleListener['CallExpression']>>[0];
type Argument = CallExpression['arguments'][number];
type Expression = Extract<Argument, { type: 'ImportExpression' }>['source'];

const MOCK_METHODS = new Set(['mock', 'doMock']);

const pathOf = (node: Argument | Expression | undefined): string | null => {
  if (node?.type === 'Literal' && typeof node.value === 'string') return node.value;
  if (node?.type === 'TemplateLiteral' && node.expressions.length === 0)
    return node.quasis[0]?.value.cooked ?? null;
  if (node?.type === 'ImportExpression') return pathOf(node.source);
  return null;
};

const isProjectPath = (path: string): boolean =>
  path.startsWith('.') || path.startsWith('/') || /^src\//.test(path);

const identifierName = (node: { type: string; name?: string }): string | null =>
  node.type === 'Identifier' ? (node.name ?? null) : null;

export const mockBoundaries: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: { description: 'Allow vi.mock only for boundaries, never for project modules.' },
    schema: [],
    messages: {
      project:
        'Do not mock project modules. Mock only boundaries (network, clock, audio, browser storage), or pass a fake in.',
    },
  },
  create: (context) => ({
    CallExpression: (node) => {
      const { callee } = node;
      if (callee.type !== 'MemberExpression' || callee.computed) return;
      if (identifierName(callee.object) !== 'vi') return;
      if (!MOCK_METHODS.has(identifierName(callee.property) ?? '')) return;
      const path = pathOf(node.arguments[0]);
      if (path !== null && isProjectPath(path)) context.report({ node, messageId: 'project' });
    },
  }),
};
