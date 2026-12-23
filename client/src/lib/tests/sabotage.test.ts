import { afterEach, expect, test, vi } from 'vitest';
import { isSabotaged } from '../sabotage';

afterEach(() => {
  vi.unstubAllEnvs();
});

test('isSabotaged is false when SS_JIG_SABOTAGE is not set or is empty', () => {
  vi.stubEnv('SS_JIG_SABOTAGE', undefined);
  expect(isSabotaged('apply-extensions-rethrows')).toBe(false);
  vi.stubEnv('SS_JIG_SABOTAGE', '');
  expect(isSabotaged('apply-extensions-rethrows')).toBe(false);
});

test('isSabotaged is true for each name in the comma list and false for a name not in it', () => {
  vi.stubEnv('SS_JIG_SABOTAGE', 'apply-extensions-rethrows,dirty-keeps-reverted');
  expect(isSabotaged('apply-extensions-rethrows')).toBe(true);
  expect(isSabotaged('dirty-keeps-reverted')).toBe(true);
  expect(isSabotaged('boundary-renders-children')).toBe(false);
});

test('isSabotaged matches a whole name, never part of one', () => {
  vi.stubEnv('SS_JIG_SABOTAGE', 'dirty-keeps-reverted');
  expect(isSabotaged('dirty')).toBe(false);
  expect(isSabotaged('dirty-keeps-reverted-extra')).toBe(false);
});

test('isSabotaged is false outside the test mode even when the variable names it', () => {
  vi.stubEnv('SS_JIG_SABOTAGE', 'boundary-renders-children');
  vi.stubEnv('MODE', 'production');
  expect(isSabotaged('boundary-renders-children')).toBe(false);
  vi.stubEnv('MODE', 'test');
  expect(isSabotaged('boundary-renders-children')).toBe(true);
});
