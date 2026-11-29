import { comments } from './comments.mjs';
import { mockBoundaries } from './mock-boundaries.mjs';
import { realTimers } from './real-timers.mjs';
import { testFocus } from './test-focus.mjs';

export const local = {
  meta: { name: 'local' },
  rules: {
    comments,
    'mock-boundaries': mockBoundaries,
    'real-timers': realTimers,
    'test-focus': testFocus,
  },
};
