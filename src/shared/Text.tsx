import { createContext, useContext } from 'react';
import { en } from './dictionary.ts';
import type { Dictionary } from './dictionary.ts';

// WHY: English is the only language until profiles arrive. Each profile then provides its own
// dictionary through this context, and the screens keep calling useText.
const TextContext = createContext<Dictionary>(en);

export const useText = (): Dictionary => useContext(TextContext);
