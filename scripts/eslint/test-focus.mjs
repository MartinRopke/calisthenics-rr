const TEST_FUNCTIONS = new Set(['test', 'it', 'describe', 'suite']);

const isReason = (node) =>
  (node?.type === 'Literal' && typeof node.value === 'string' && node.value.trim() !== '') ||
  (node?.type === 'TemplateLiteral' && node.quasis.some((q) => q.value.cooked.trim() !== ''));

const baseName = (callee) => {
  if (callee.type === 'Identifier') return callee.name;
  if (callee.type === 'MemberExpression') return baseName(callee.object);
  return null;
};

const propertyName = (node) =>
  node.type === 'MemberExpression' && !node.computed ? node.property.name : null;

const checkMethod = (context, node) => {
  const method = propertyName(node.callee);
  if (method === 'only') context.report({ node, messageId: 'only' });
  if (method !== 'skip') return;
  const onTestFunction = TEST_FUNCTIONS.has(baseName(node.callee.object));
  if (onTestFunction || !isReason(node.arguments[0]))
    context.report({ node, messageId: 'skipReason' });
};

const checkOptions = (context, node) => {
  if (!TEST_FUNCTIONS.has(baseName(node.callee))) return;
  for (const arg of node.arguments) {
    if (arg.type !== 'ObjectExpression') continue;
    for (const prop of arg.properties) {
      const key =
        prop.type === 'Property' && !prop.computed ? (prop.key.name ?? prop.key.value) : null;
      if (key === 'only') context.report({ node: prop, messageId: 'only' });
      if (key === 'skip' && !isReason(prop.value))
        context.report({ node: prop, messageId: 'skipReason' });
    }
  }
};

export const testFocus = {
  meta: {
    type: 'problem',
    docs: { description: 'Forbid focused tests and tests skipped without a written reason.' },
    schema: [],
    messages: {
      only: 'Do not commit focused tests (.only). They silently skip the rest of the suite.',
      skipReason: "Give a reason for the skip: { skip: 'reason' } or t.skip('reason').",
    },
  },
  create: (context) => ({
    CallExpression: (node) => {
      checkMethod(context, node);
      checkOptions(context, node);
    },
  }),
};
