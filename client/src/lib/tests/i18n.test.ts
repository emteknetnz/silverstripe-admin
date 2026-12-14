import { afterEach, expect, test, vi } from 'vitest';
import { _t, inject, sprintf } from '../i18n';

afterEach(() => {
    vi.unstubAllGlobals();
});

const getSs = () => Reflect.get(window, 'ss');

test('_t returns the fallback when there is no window.ss', () => {
    expect(getSs()).toBeUndefined();
    expect(_t('A.B', 'Hello')).toBe('Hello');
});

test('_t returns the fallback when window.ss has no i18n', () => {
    vi.stubGlobal('ss', {});
    expect(_t('A.B', 'Hello')).toBe('Hello');
});

test('_t delegates to window.ss.i18n._t with the key and the fallback', () => {
    const stub = vi.fn(() => 'Hi');
    vi.stubGlobal('ss', { i18n: { _t: stub } });
    expect(_t('A.B', 'Hello')).toBe('Hi');
    expect(stub).toHaveBeenCalledTimes(1);
    expect(stub).toHaveBeenCalledWith('A.B', 'Hello');
});

test('_t looks up window.ss at call time, not at import time', () => {
    vi.stubGlobal('ss', { i18n: { _t: () => 'Later' } });
    expect(_t('A.B', 'Hello')).toBe('Later');
});

test('sprintf replaces each %s in order when there is no window.ss', () => {
    expect(sprintf('%s of %s', 1, 2)).toBe('1 of 2');
});

test('sprintf delegates to window.ss.i18n.sprintf', () => {
    const stub = vi.fn(() => 'S');
    vi.stubGlobal('ss', { i18n: { sprintf: stub } });
    expect(sprintf('%s of %s', 1, 2)).toBe('S');
    expect(stub).toHaveBeenCalledTimes(1);
    expect(stub).toHaveBeenCalledWith('%s of %s', 1, 2);
});

test('inject replaces each {name} when there is no window.ss', () => {
    expect(inject('{a}-{b}', { a: 1, b: 'x' })).toBe('1-x');
});

test('inject keeps a placeholder whose name is not in the map', () => {
    expect(inject('{a}-{c}', { a: 1 })).toBe('1-{c}');
});

test('inject delegates to window.ss.i18n.inject', () => {
    const stub = vi.fn(() => 'I');
    vi.stubGlobal('ss', { i18n: { inject: stub } });
    expect(inject('{a}', { a: 1 })).toBe('I');
    expect(stub).toHaveBeenCalledTimes(1);
    expect(stub).toHaveBeenCalledWith('{a}', { a: 1 });
});

test('importing lib/i18n does not load the classic i18n.js', async () => {
    vi.resetModules();
    expect(getSs()).toBeUndefined();
    await import('../i18n');
    expect(getSs()).toBeUndefined();
    expect('i18n' in window).toBe(false);
});
