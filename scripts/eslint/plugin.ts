import { comments } from './comments.ts';
import { mockBoundaries } from './mock-boundaries.ts';
import { realTimers } from './real-timers.ts';
import { testFocus } from './test-focus.ts';

export const local = {
  meta: { name: 'local' },
  rules: {
    comments,
    'mock-boundaries': mockBoundaries,
    'real-timers': realTimers,
    'test-focus': testFocus,
  },
};
