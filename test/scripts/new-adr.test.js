import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { nextNumber, planAdr, slugify } from '../../scripts/lib/new-adr.mjs';

describe('nextNumber', () => {
  it('follows the highest numbered ADR file', () => {
    assert.equal(
      nextNumber(['README.md', '0002-modern-javascript.md', '0014-deterministic-first.md']),
      '0015'
    );
  });
});

describe('slugify', () => {
  it('keeps lower case words joined by hyphens', () => {
    assert.equal(
      slugify('Deterministic first: where each rule lives'),
      'deterministic-first-where-each-rule-lives'
    );
  });

  it('drops punctuation such as slashes and dots', () => {
    assert.equal(slugify('Tests in a top-level test/ folder'), 'tests-in-a-top-level-test-folder');
    assert.equal(slugify('TDD with node:test.'), 'tdd-with-node-test');
  });
});

describe('planAdr', () => {
  const decisionsIndex = [
    '# Decisions',
    '',
    'Intro.',
    '',
    '- [0001 First](0001-first.md)',
    '- [0002 Second](0002-second.md)',
    '',
  ].join('\n');
  const readme = [
    '### Decisions',
    '',
    '- [0001 First](docs/decisions/0001-first.md)',
    '- [0002 Second](docs/decisions/0002-second.md)',
    '',
    '## Future ideas',
    '',
  ].join('\n');
  const plan = planAdr({
    title: 'Skills call scripts',
    fileNames: ['README.md', '0001-first.md', '0002-second.md'],
    decisionsIndex,
    readme,
  });

  it('names the file with the next number and the slug', () => {
    assert.equal(plan.fileName, '0003-skills-call-scripts.md');
  });

  it('renders the ADR template with the number, title and empty sections', () => {
    assert.equal(
      plan.content,
      [
        '# 0003 Skills call scripts',
        '',
        'Status: accepted',
        '',
        '## Context',
        '',
        '## Decision',
        '',
        '## Consequences',
        '',
      ].join('\n')
    );
  });

  it('adds the ADR after the last entry of the decisions index', () => {
    assert.match(
      plan.decisionsIndex,
      /- \[0002 Second\]\(0002-second\.md\)\n- \[0003 Skills call scripts\]\(0003-skills-call-scripts\.md\)\n$/
    );
  });

  it('adds the ADR after the last entry of the README list, with the folder in the link', () => {
    assert.match(
      plan.readme,
      /0002-second\.md\)\n- \[0003 Skills call scripts\]\(docs\/decisions\/0003-skills-call-scripts\.md\)\n\n## Future ideas/
    );
  });

  it('rejects an empty title', () => {
    assert.throws(() => planAdr({ title: '  ', fileNames: [], decisionsIndex, readme }), /title/);
  });

  it('rejects an index without an ADR list', () => {
    assert.throws(
      () => planAdr({ title: 'X', fileNames: [], decisionsIndex: '# Decisions\n', readme }),
      /no ADR list/
    );
  });
});
