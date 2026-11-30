// WHY: the app ships only these runtime packages, bundled by Vite and served by the home
// server (ADR 0016). Adding a name here needs Martin's approval first; it is not a way to
// silence the check.
export const ALLOWED_RUNTIME_PACKAGES = ['react', 'react-dom', 'zod'];

const dependencyNames = (pkg: unknown): string[] =>
  typeof pkg === 'object' &&
  pkg !== null &&
  'dependencies' in pkg &&
  typeof pkg.dependencies === 'object' &&
  pkg.dependencies !== null
    ? Object.keys(pkg.dependencies)
    : [];

export const findUnallowedDependencies = (pkg: unknown, allowed: readonly string[]): string[] =>
  dependencyNames(pkg).filter((name) => !allowed.includes(name));
