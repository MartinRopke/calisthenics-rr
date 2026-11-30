const SAFE_NAME = /^[a-z0-9][a-z0-9-]*$/;

const VIEWPORTS = [
  { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  {
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
  },
] as const;

const SCHEMES = ['light', 'dark'] as const;

export type VerifyOptions = Readonly<{ name: string; clicks: readonly string[] }>;

export const parseArgs = (argv: readonly string[]): VerifyOptions => {
  let name = 'home';
  const clicks: string[] = [];
  for (let i = 0; i < argv.length; i += 2) {
    const [flag, value] = [argv[i], argv[i + 1]];
    if (flag !== '--name' && flag !== '--click') throw new Error(`unknown option ${String(flag)}`);
    if (value === undefined) throw new Error(`${flag} needs a value`);
    if (flag === '--click') clicks.push(value);
    else name = value;
  }
  if (!SAFE_NAME.test(name)) {
    throw new Error('the name must be lower case letters, digits and hyphens');
  }
  return { name, clicks };
};

export const shotPlan = (name: string) =>
  VIEWPORTS.flatMap((device) =>
    SCHEMES.map((colorScheme) => ({
      ...device,
      colorScheme,
      file: `verify-${name}-${String(device.viewport.width)}-${colorScheme}.png`,
    }))
  );
