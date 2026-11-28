import { comments } from './comments.mjs';
import { testFocus } from './test-focus.mjs';

export const local = {
  meta: { name: 'local' },
  rules: { comments, 'test-focus': testFocus },
};
