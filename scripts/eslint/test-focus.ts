import type { Rule } from 'eslint';

type CallExpression = Parameters<NonNullable<Rule.RuleListener['CallExpression']>>[0];
type Callee = CallExpression['callee'];
type Argument = CallExpression['arguments'][number];
type ObjectProperty = Extract<
  Extract<Argument, { type: 'ObjectExpression' }>['properties'][number],
  { type: 'Property' }
>;

const TEST_FUNCTIONS = new Set(['test', 'it', 'describe', 'suite']);

const isReason = (node: Argument | ObjectProperty['value'] | undefined): boolean =>
  (node?.type === 'Literal' && typeof node.value === 'string' && node.value.trim() !== '') ||
  (node?.type === 'TemplateLiteral' &&
    node.quasis.some((q) => (q.value.cooked ?? '').trim() !== ''));

const baseName = (callee: Callee): string | null => {
  if (callee.type === 'Identifier') return callee.name;
  if (callee.type === 'MemberExpression') return baseName(callee.object);
  return null;
};

const isTestFunction = (callee: Callee): boolean => TEST_FUNCTIONS.has(baseName(callee) ?? '');

const checkMethod = (context: Rule.RuleContext, node: CallExpression): void => {
  const { callee } = node;
  if (callee.type !== 'MemberExpression' || callee.computed) return;
  const method = callee.property.type === 'Identifier' ? callee.property.name : null;
  if (method === 'only') context.report({ node, messageId: 'only' });
  if (method !== 'skip') return;
  if (isTestFunction(callee.object) || !isReason(node.arguments[0]))
    context.report({ node, messageId: 'skipReason' });
};

const checkOptions = (context: Rule.RuleContext, node: CallExpression): void => {
  if (!isTestFunction(node.callee)) return;
  for (const arg of node.arguments) {
    if (arg.type !== 'ObjectExpression') continue;
    for (const prop of arg.properties) {
      if (prop.type !== 'Property' || prop.computed) continue;
      const key =
        prop.key.type === 'Identifier'
          ? prop.key.name
          : prop.key.type === 'Literal'
            ? prop.key.value
            : null;
      if (key === 'only') context.report({ node: prop, messageId: 'only' });
      if (key === 'skip' && !isReason(prop.value))
        context.report({ node: prop, messageId: 'skipReason' });
    }
  }
};

export const testFocus: Rule.RuleModule = {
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
