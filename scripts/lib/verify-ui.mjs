const SAFE_NAME = /^[a-z0-9][a-z0-9-]*$/;

const VIEWPORTS = [
  { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  {
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
  },
];

const SCHEMES = ['light', 'dark'];

export const parseArgs = (argv) => {
  const options = { name: 'home', clicks: [] };
  for (let i = 0; i < argv.length; i += 2) {
    const [flag, value] = [argv[i], argv[i + 1]];
    if (flag !== '--name' && flag !== '--click') throw new Error(`unknown option ${flag}`);
    if (value === undefined) throw new Error(`${flag} needs a value`);
    if (flag === '--click') options.clicks.push(value);
    else options.name = value;
  }
  if (!SAFE_NAME.test(options.name)) {
    throw new Error('the name must be lower case letters, digits and hyphens');
  }
  return options;
};

export const shotPlan = (name) =>
  VIEWPORTS.flatMap((device) =>
    SCHEMES.map((colorScheme) => ({
      ...device,
      colorScheme,
      file: `verify-${name}-${device.viewport.width}-${colorScheme}.png`,
    }))
  );
