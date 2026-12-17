import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import Toast from '../Toast';

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

test('renders its text in an assertive alert with a Dismiss button', () => {
    const onDismiss = vi.fn();
    render(
        <Toast
            type="notice"
            text="Foo bar"
            dismissed={false}
            onDismiss={onDismiss}
        />,
    );
    const content = screen.getByText('Foo bar');
    expect(content.innerHTML).toBe('Foo bar');
    expect(content.classList.contains('toast__content')).toBe(true);
    expect(content.getAttribute('role')).toBe('alert');
    expect(content.getAttribute('aria-live')).toBe('assertive');
    expect(content.getAttribute('aria-atomic')).toBe('true');
    const root = content.closest('.toast');
    expect(root).not.toBeNull();
    expect(root?.classList.contains('toast--notice')).toBe(true);
    expect(root?.classList.contains('toast--dismissing')).toBe(false);
    const close = screen.getByRole('button', { name: 'Dismiss' });
    expect(close.classList.contains('toast__close')).toBe(true);
    expect(close.classList.contains('btn--no-text')).toBe(true);
    expect(close.getAttribute('aria-label')).toBe('Dismiss');
    expect(close.textContent).toBe('');
    expect(close.querySelector('span.font-icon-cancel')).not.toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(root?.querySelector('.toast__actions')).toBeNull();
    expect(fireEvent.click(close)).toBe(false);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledWith();
});

test('marks a dismissed toast and takes its type as a modifier', () => {
    const { unmount } = render(
        <Toast type="warning" text="Foo bar" dismissed onDismiss={vi.fn()} />,
    );
    const dismissedRoot = screen.getByText('Foo bar').closest('.toast');
    expect(dismissedRoot?.classList.contains('toast--warning')).toBe(true);
    expect(dismissedRoot?.classList.contains('toast--dismissing')).toBe(true);
    unmount();
    render(<Toast type="error" text="Foo bar" dismissed={false} />);
    const root = screen.getByText('Foo bar').closest('.toast');
    expect(root?.classList.contains('toast--error')).toBe(true);
    expect(root?.classList.contains('toast--dismissing')).toBe(false);
    expect(() =>
        fireEvent.click(screen.getByRole('button', { name: 'Dismiss' })),
    ).not.toThrow();
});

test('renders its actions and dismisses after one fires', () => {
    const onClick = vi.fn();
    const onDismiss = vi.fn();
    const { unmount } = render(
        <Toast
            type="success"
            text="Saved"
            dismissed={false}
            onDismiss={onDismiss}
            actions={[{ name: 'undo', label: 'Undo', onClick }]}
        />,
    );
    const undo = screen.getByRole('button', { name: 'Undo' });
    expect(undo.classList.contains('toast__action')).toBe(true);
    expect(undo.closest('.toast__actions')).not.toBeNull();
    fireEvent.click(undo);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    unmount();
    const dismissedClick = vi.fn();
    const dismissedDismiss = vi.fn();
    render(
        <Toast
            type="success"
            text="Saved"
            dismissed
            onDismiss={dismissedDismiss}
            actions={[{ name: 'undo', label: 'Undo', onClick: dismissedClick }]}
        />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(dismissedClick).not.toHaveBeenCalled();
    expect(dismissedDismiss).not.toHaveBeenCalled();
});

test('asks _t for Admin.DISMISS', () => {
    const stub = vi.fn((key: string, fallback: string) =>
        key === 'Admin.DISMISS' ? 'Schliessen' : fallback,
    );
    vi.stubGlobal('ss', { i18n: { _t: stub } });
    render(<Toast type="notice" text="Foo bar" dismissed={false} />);
    expect(screen.getByRole('button', { name: 'Schliessen' })).toBeTruthy();
    expect(stub).toHaveBeenCalledWith('Admin.DISMISS', 'Dismiss');
});

test('keys its actions by name, so two actions with the same label both render', () => {
    render(
        <Toast
            type="success"
            text="Saved"
            dismissed={false}
            actions={[
                { name: 'one', label: 'Open', href: '/a' },
                { name: 'two', label: 'Open', href: '/b' },
            ]}
        />,
    );
    const links = screen.getAllByRole('link', { name: 'Open' });
    expect(links).toHaveLength(2);
    expect(links[0].getAttribute('href')).toBe('/a');
    expect(links[1].getAttribute('href')).toBe('/b');
});

test('does not accept a type outside the four toast types', () => {
    // @ts-expect-error info is not a toast type
    render(<Toast type="info" text="x" dismissed={false} />);
    expect(screen.getByText('x').closest('.toast')?.classList).toContain(
        'toast--info',
    );
});
