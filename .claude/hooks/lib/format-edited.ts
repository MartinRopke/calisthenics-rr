import { isAbsolute, relative, resolve } from 'node:path';

const LINTED = /\.(js|mjs|cjs|ts|tsx)$/;

export type FormatPlan = Readonly<{ file: string; eslint: boolean }>;

export const planFormat = (filePath: string | undefined, project: string): FormatPlan | null => {
  if (!filePath) return null;
  const file = relative(project, resolve(project, filePath));
  if (file.startsWith('..') || isAbsolute(file)) return null;
  return { file, eslint: LINTED.test(file) };
};
