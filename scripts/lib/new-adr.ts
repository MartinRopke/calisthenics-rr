const ADR_FILE = /^(\d{4})-.+\.md$/;

export const nextNumber = (fileNames: readonly string[]): string => {
  const numbers = fileNames.flatMap((f) => {
    const digits = ADR_FILE.exec(f)?.[1];
    return digits ? [Number(digits)] : [];
  });
  return String(Math.max(0, ...numbers) + 1).padStart(4, '0');
};

export const slugify = (title: string): string =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const ADR_ENTRY = /^- \[\d{4} /;

const insertEntry = (text: string, entry: string, name: string): string => {
  const lines = text.split('\n');
  const last = lines.findLastIndex((l) => ADR_ENTRY.test(l));
  if (last < 0) throw new Error(`${name} has no ADR list`);
  lines.splice(last + 1, 0, entry);
  return lines.join('\n');
};

const renderAdr = (heading: string): string =>
  [
    `# ${heading}`,
    '',
    'Status: accepted',
    '',
    '## Context',
    '',
    '## Decision',
    '',
    '## Consequences',
    '',
  ].join('\n');

type AdrInput = Readonly<{
  title: string;
  fileNames: readonly string[];
  decisionsIndex: string;
  readme: string;
}>;

type AdrPlan = Readonly<{
  fileName: string;
  content: string;
  decisionsIndex: string;
  readme: string;
}>;

export const planAdr = ({ title, fileNames, decisionsIndex, readme }: AdrInput): AdrPlan => {
  const clean = title.trim();
  if (!clean) throw new Error('give the ADR a title');
  const number = nextNumber(fileNames);
  const fileName = `${number}-${slugify(clean)}.md`;
  const heading = `${number} ${clean}`;
  return {
    fileName,
    content: renderAdr(heading),
    decisionsIndex: insertEntry(
      decisionsIndex,
      `- [${heading}](${fileName})`,
      'docs/decisions/README.md'
    ),
    readme: insertEntry(readme, `- [${heading}](docs/decisions/${fileName})`, 'README.md'),
  };
};
