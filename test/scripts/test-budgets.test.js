import { test } from 'vitest';
import assert from 'node:assert/strict';
import vitestConfig, { projectsFor } from '../../vitest.config.mjs';
import { e2eConfig } from '../../playwright.config.mjs';

const project = (name, env = {}) => projectsFor(env).find((p) => p.test.name === name).test;

test('a unit test fails after 200 ms', () => {
  assert.equal(project('unit').testTimeout, 200);
  assert.deepEqual(project('unit').include, ['test/unit/**/*.test.{js,ts}']);
});

test('a component test renders into jsdom and fails after 200 ms', () => {
  assert.equal(project('components').environment, 'jsdom');
  assert.equal(project('components').testTimeout, 200);
  assert.deepEqual(project('components').include, ['test/unit/**/*.test.tsx']);
});

test('no Vitest test is retried', () => {
  assert.equal(vitestConfig.test.retry, 0);
});

test('on CI each per test budget is 5 times looser, for a slow and cold runner', () => {
  assert.equal(project('unit', { CI: 'true' }).testTimeout, 1000);
  assert.equal(project('components', { CI: 'true' }).testTimeout, 1000);
  assert.equal(project('scripts', { CI: 'true' }).testTimeout, 25_000);
  assert.equal(project('server', { CI: 'true' }).testTimeout, 25_000);
});

test('script and server tests, which spawn processes, keep a looser per test budget', () => {
  assert.equal(project('scripts').testTimeout, 5000);
  assert.equal(project('server').testTimeout, 5000);
});

test('an e2e test fails after 30 s, with no retries and flaky tests counted as failures', () => {
  const config = e2eConfig({});
  assert.equal(config.timeout, 30_000);
  assert.equal(config.retries, 0);
  assert.equal(config.failOnFlakyTests, true);
});

test('the e2e suite fails after 4 min in CI and has no suite budget elsewhere', () => {
  assert.equal(e2eConfig({ CI: 'true' }).globalTimeout, 240_000);
  assert.equal(e2eConfig({}).globalTimeout, 0);
});

test('the e2e runs two tests at a time in CI and one at a time elsewhere', () => {
  assert.equal(e2eConfig({ CI: 'true' }).workers, 2);
  assert.equal(e2eConfig({}).workers, 1);
});
