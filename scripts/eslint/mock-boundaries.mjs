const MOCK_METHODS = new Set(['mock', 'doMock']);

const pathOf = (node) => {
  if (node?.type === 'Literal' && typeof node.value === 'string') return node.value;
  if (node?.type === 'TemplateLiteral' && node.expressions.length === 0)
    return node.quasis[0].value.cooked;
  if (node?.type === 'ImportExpression') return pathOf(node.source);
  return null;
};

const isProjectPath = (path) => path.startsWith('.') || path.startsWith('/') || /^src\//.test(path);

export const mockBoundaries = {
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
      if (callee.object.name !== 'vi' || !MOCK_METHODS.has(callee.property.name)) return;
      const path = pathOf(node.arguments[0]);
      if (path !== null && isProjectPath(path)) context.report({ node, messageId: 'project' });
    },
  }),
};
