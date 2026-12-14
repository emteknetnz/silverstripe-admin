import { act, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const addRoot = () => {
    const root = document.createElement('div');
    root.id = 'shell-root';
    document.body.appendChild(root);
    return root;
};

beforeEach(() => {
    vi.resetModules();
    document.body.innerHTML = '';
});

afterEach(() => {
    vi.restoreAllMocks();
});

test('bootShell renders the main landmark into #shell-root', async () => {
    const root = addRoot();
    const { bootShell } = await import('../bootShell');
    act(() => {
        bootShell();
    });
    const mains = within(root).getAllByRole('main');
    expect(mains).toHaveLength(1);
    expect(root.contains(mains[0] ?? null)).toBe(true);
    expect(screen.getAllByRole('main')).toHaveLength(1);
});

test('bootShell sets data-ss-ready to true on #shell-root after the render', async () => {
    const root = addRoot();
    const { bootShell } = await import('../bootShell');
    expect(root.hasAttribute('data-ss-ready')).toBe(false);
    act(() => {
        bootShell();
    });
    expect(root.getAttribute('data-ss-ready')).toBe('true');
});

test('bootShell throws an Error naming #shell-root when the root is missing', async () => {
    const { bootShell } = await import('../bootShell');
    expect(() => bootShell()).toThrow(Error);
    expect(() => bootShell()).toThrow('#shell-root');
    expect(document.body.innerHTML).toBe('');
});

test('a second bootShell call keeps the first root and leaves one main', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const root = addRoot();
    const { bootShell } = await import('../bootShell');
    act(() => {
        bootShell();
    });
    const first = within(root).getByRole('main');
    act(() => {
        bootShell();
    });
    expect(within(root).getAllByRole('main')).toHaveLength(1);
    expect(within(root).getByRole('main')).toBe(first);
    expect(errorSpy).not.toHaveBeenCalled();
});

test('importing library adds nothing to #shell-root', async () => {
    const root = addRoot();
    await act(async () => {
        await import('../library');
    });
    expect(root.childNodes).toHaveLength(0);
    expect(root.hasAttribute('data-ss-ready')).toBe(false);
    expect(screen.queryAllByRole('main')).toHaveLength(0);
});

test('the library exports bootShell and the six names other modules import', async () => {
    const mod = await import('../library');
    expect(Object.keys(mod).sort()).toEqual([
        'BackButton',
        'Button',
        'ModalCloseButton',
        '_t',
        'bootShell',
        'inject',
        'sprintf',
    ]);
    expect(typeof mod.bootShell).toBe('function');
});
