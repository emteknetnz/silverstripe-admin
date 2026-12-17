import type { ReactNode } from 'react';
import {
    act,
    cleanup,
    fireEvent,
    render,
    renderHook,
    screen,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { expectConsole } from '../../../../../../../../tests/setup/console-guard';
import ToastsContainer, { ToastsProvider, useToasts } from '../ToastsContainer';

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

const wrapper = ({ children }: { children: ReactNode }) => (
    <ToastsProvider>
        <ToastsContainer />
        {children}
    </ToastsProvider>
);

const advance = (ms: number) => {
    act(() => {
        vi.advanceTimersByTime(ms);
    });
};

const toastOf = (text: string) => {
    const root = screen.getByText(text).closest('.toast');
    if (!root) {
        throw new Error(`The toast "${text}" was not rendered`);
    }
    return root;
};

test('renders an empty polite region from the provider, with no Redux store', () => {
    const { container } = render(
        <ToastsProvider>
            <ToastsContainer />
        </ToastsProvider>,
    );
    const region = container.querySelector('.toasts');
    expect(region).not.toBeNull();
    expect(region?.getAttribute('aria-live')).toBe('polite');
    expect(screen.queryAllByRole('alert')).toHaveLength(0);
});

test('toast() shows an entry with type notice by default and returns an id', () => {
    const { result } = renderHook(() => useToasts(), { wrapper });
    let id = '';
    act(() => {
        id = result.current.toast({ text: 'Saved' });
    });
    expect(typeof id).toBe('string');
    expect(id).not.toBe('');
    expect(screen.getByText('Saved').getAttribute('role')).toBe('alert');
    const root = toastOf('Saved');
    expect(root.classList.contains('toast--notice')).toBe(true);
    expect(root.classList.contains('toast--dismissing')).toBe(false);
    expect(result.current.toasts).toHaveLength(1);
    const [entry] = result.current.toasts;
    expect(entry.id).toBe(id);
    expect(entry.text).toBe('Saved');
    expect(entry.type).toBe('notice');
    expect(entry.dismissed).toBe(false);
});

test('toast() takes a type, and two toasts with the same text get different ids', () => {
    const { result } = renderHook(() => useToasts(), { wrapper });
    let a = '';
    let b = '';
    act(() => {
        a = result.current.toast({ text: 'Same', type: 'error', stay: true });
        b = result.current.toast({ text: 'Same', type: 'success', stay: true });
    });
    expect(a).not.toBe(b);
    const texts = screen.getAllByText('Same');
    expect(texts).toHaveLength(2);
    const roots = document.querySelectorAll('.toast');
    expect(roots[0].classList.contains('toast--error')).toBe(true);
    expect(roots[1].classList.contains('toast--success')).toBe(true);
    expect(result.current.toasts.map((t) => t.type)).toEqual([
        'error',
        'success',
    ]);
});

test('dismiss(id) marks the toast as dismissing, then removes only that toast after 1200 ms', () => {
    const { result } = renderHook(() => useToasts(), { wrapper });
    let a = '';
    let b = '';
    act(() => {
        a = result.current.toast({ text: 'First', stay: true });
        b = result.current.toast({ text: 'Second', stay: true });
    });
    act(() => result.current.dismiss(a));
    expect(toastOf('First').classList.contains('toast--dismissing')).toBe(true);
    expect(result.current.toasts.find((t) => t.id === a)?.dismissed).toBe(true);
    advance(1199);
    expect(screen.queryByText('First')).not.toBeNull();
    advance(1);
    expect(screen.queryByText('First')).toBeNull();
    expect(result.current.toasts.map((t) => t.id)).toEqual([b]);
    expect(toastOf('Second').classList.contains('toast--dismissing')).toBe(
        false,
    );
});

test("the toast's Dismiss button dismisses that toast", () => {
    const { result } = renderHook(() => useToasts(), { wrapper });
    act(() => {
        result.current.toast({ text: 'Bye', stay: true });
    });
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(toastOf('Bye').classList.contains('toast--dismissing')).toBe(true);
    advance(1200);
    expect(screen.queryByText('Bye')).toBeNull();
    expect(result.current.toasts).toHaveLength(0);
});

test('a non-stay toast is dismissed after 6000 ms; a stay toast is not', () => {
    const { result } = renderHook(() => useToasts(), { wrapper });
    act(() => {
        result.current.toast({ text: 'Brief' });
        result.current.toast({ text: 'Sticky', stay: true });
    });
    advance(5999);
    expect(toastOf('Brief').classList.contains('toast--dismissing')).toBe(
        false,
    );
    advance(1);
    expect(toastOf('Brief').classList.contains('toast--dismissing')).toBe(true);
    advance(1200);
    expect(screen.queryByText('Brief')).toBeNull();
    expect(toastOf('Sticky').classList.contains('toast--dismissing')).toBe(
        false,
    );
    expect(result.current.toasts).toHaveLength(1);
});

test('hovering the area pauses the timed dismissal, and leaving it resumes it', () => {
    const { result } = renderHook(() => useToasts(), { wrapper });
    act(() => {
        result.current.toast({ text: 'Hover me' });
    });
    advance(1000);
    fireEvent.mouseEnter(toastOf('Hover me'));
    advance(10000);
    expect(screen.queryByText('Hover me')).not.toBeNull();
    expect(toastOf('Hover me').classList.contains('toast--dismissing')).toBe(
        false,
    );
    fireEvent.mouseLeave(toastOf('Hover me'));
    advance(100 + 6000 + 1200);
    expect(screen.queryByText('Hover me')).toBeNull();
});

test('a toast action fires its onClick and dismisses the toast', () => {
    const onClick = vi.fn();
    const { result } = renderHook(() => useToasts(), { wrapper });
    act(() => {
        result.current.toast({
            text: 'Deleted',
            stay: true,
            actions: [{ name: 'undo', label: 'Undo', onClick }],
        });
    });
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(toastOf('Deleted').classList.contains('toast--dismissing')).toBe(
        true,
    );
    advance(1200);
    expect(screen.queryByText('Deleted')).toBeNull();
});

test('useToasts() outside a ToastsProvider throws an error that names ToastsProvider', () => {
    expectConsole('error', /The above error occurred/);
    expect(() => renderHook(() => useToasts())).toThrow(/ToastsProvider/);
});
