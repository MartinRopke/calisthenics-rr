// WHY: the app ships only these runtime packages, bundled by Vite and served by the home
// server (ADR 0016). Adding a name here needs Martin's approval first; it is not a way to
// silence the check.
export const ALLOWED_RUNTIME_PACKAGES = ['react', 'react-dom', 'zod'];

export const findUnallowedDependencies = (pkg, allowed) =>
  Object.keys(pkg.dependencies ?? {}).filter((name) => !allowed.includes(name));
