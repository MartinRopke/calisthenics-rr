import { isAbsolute, relative, resolve } from 'node:path';

const LINTED = /\.(js|mjs|cjs)$/;

export const planFormat = (filePath, project) => {
  if (!filePath) return null;
  const file = relative(project, resolve(project, filePath));
  if (file.startsWith('..') || isAbsolute(file)) return null;
  return { file, prettier: true, eslint: LINTED.test(file) };
};
