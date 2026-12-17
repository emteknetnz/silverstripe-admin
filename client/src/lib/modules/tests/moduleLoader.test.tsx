import { render, screen, cleanup } from '@testing-library/react';
import { Suspense } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { onIdle } from '../../probe';
import { lazyComponent, loadModule } from '../moduleLoader';

afterEach(cleanup);

const HELLO = 'Hello slot';

type Loaded = { default: unknown };

const defer = () => {
    let resolve: (value: Loaded) => void = () => {};
    let reject: (error: unknown) => void = () => {};
    const promise = new Promise<Loaded>((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
};

const flushMicrotasks = () =>
    new Promise<void>((resolve) => setTimeout(resolve, 0));

test('loadModule imports one URL once and shares the module', async () => {
    const url = '/_resources/app/client/dist/t-one.js';
    const importer = vi.fn<(url: string) => Promise<Loaded>>(() =>
        Promise.resolve({ default: 'A' }),
    );
    const first = await loadModule(url, importer);
    const second = await loadModule(url, importer);
    expect(importer).toHaveBeenCalledTimes(1);
    expect(importer).toHaveBeenCalledWith(url);
    expect(second).toBe(first);
    expect(first.default).toBe('A');
});

test('loadModule does not cache a failed import', async () => {
    const url = '/_resources/app/client/dist/t-two.js';
    const error = new Error('network down');
    const importer = vi
        .fn<(url: string) => Promise<Loaded>>()
        .mockRejectedValueOnce(error)
        .mockResolvedValueOnce({ default: 'B' });
    await expect(loadModule(url, importer)).rejects.toBe(error);
    const second = await loadModule(url, importer);
    expect(second.default).toBe('B');
    expect(importer).toHaveBeenCalledTimes(2);
});

test('a pending import counts as a screen load until it resolves', async () => {
    const url = '/_resources/app/client/dist/t-pending-ok.js';
    const deferred = defer();
    const loading = loadModule(url, () => deferred.promise);
    const idle = vi.fn();
    onIdle(idle);
    expect(idle).not.toHaveBeenCalled();
    deferred.resolve({ default: 'C' });
    await loading;
    await flushMicrotasks();
    expect(idle).toHaveBeenCalledTimes(1);
});

test('a pending import counts as a screen load until it rejects', async () => {
    const url = '/_resources/app/client/dist/t-pending-bad.js';
    const deferred = defer();
    const loading = loadModule(url, () => deferred.promise).catch(() => {});
    const idle = vi.fn();
    onIdle(idle);
    expect(idle).not.toHaveBeenCalled();
    deferred.reject(new Error('gone'));
    await loading;
    await flushMicrotasks();
    expect(idle).toHaveBeenCalledTimes(1);
});

test('lazyComponent is cached per URL and renders the default export', async () => {
    const url = '/_resources/app/client/dist/t-lazy.js';
    const importer = vi.fn<(url: string) => Promise<Loaded>>(() =>
        Promise.resolve({ default: () => <p>{HELLO}</p> }),
    );
    const First = lazyComponent(url, importer);
    const Second = lazyComponent(url, importer);
    expect(First).toBe(Second);
    render(
        <Suspense fallback={null}>
            <First />
            <Second />
        </Suspense>,
    );
    expect(await screen.findAllByText('Hello slot')).toHaveLength(2);
    expect(importer).toHaveBeenCalledTimes(1);
});
