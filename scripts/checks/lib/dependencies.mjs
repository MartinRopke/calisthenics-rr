export const findUnallowedDependencies = (pkg, allowed) =>
  Object.keys(pkg.dependencies ?? {}).filter((name) => !allowed.includes(name));
