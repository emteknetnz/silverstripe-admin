import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import WrappedIndicator, {
    Component as UnsavedChangesIndicator,
} from '../UnsavedChangesIndicator';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

test('renders nothing at level none, which is the default', () => {
    const first = render(<UnsavedChangesIndicator level="none" />);
    expect(first.container.firstChild).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
    first.unmount();
    const second = render(<UnsavedChangesIndicator />);
    expect(second.container.firstChild).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
});

test('renders the notice level with the info icon and both messages', () => {
    render(<UnsavedChangesIndicator level="notice" elapsedMinutes={5} />);
    const status = screen.getByRole('status');
    expect(status.className).toBe(
        'unsaved-changes-indicator unsaved-changes-indicator--notice',
    );
    expect(status.getAttribute('title')).toBe('Unsaved changes: 5 mins');
    expect(status.getAttribute('aria-live')).toBe('off');
    expect(
        screen
            .getByText('Unsaved changes: 5 mins')
            .classList.contains('unsaved-changes-indicator__full'),
    ).toBe(true);
    const short = screen.getByText('5 mins');
    expect(short.classList.contains('unsaved-changes-indicator__short')).toBe(
        true,
    );
    expect(short.getAttribute('aria-hidden')).toBe('true');
    const icon = status.querySelector('.font-icon');
    for (const name of [
        'unsaved-changes-indicator__icon',
        'font-icon',
        'font-icon-info-circled',
    ]) {
        expect(icon?.classList.contains(name)).toBe(true);
    }
    expect(icon?.getAttribute('aria-hidden')).toBe('true');
    expect(status.querySelector('.font-icon-attention')).toBeNull();
});

test('uses the warning class and the attention icon at the warning level', () => {
    render(<UnsavedChangesIndicator level="warning" elapsedMinutes={10} />);
    const status = screen.getByRole('status');
    expect(status.className).toBe(
        'unsaved-changes-indicator unsaved-changes-indicator--warning',
    );
    expect(status.querySelector('.font-icon-attention')).not.toBeNull();
    expect(status.querySelector('.font-icon-info-circled')).toBeNull();
    expect(screen.getByText('Unsaved changes: 10 mins')).toBeTruthy();
    expect(screen.getByText('10 mins')).toBeTruthy();
});

test('shows 0 minutes, not an empty placeholder', () => {
    render(<UnsavedChangesIndicator level="notice" />);
    expect(screen.getByRole('status').getAttribute('title')).toBe(
        'Unsaved changes: 0 mins',
    );
    expect(screen.getByText('0 mins')).toBeTruthy();
});

test('sets aria-live to polite only when the level changes to a shown level', () => {
    const { rerender } = render(
        <UnsavedChangesIndicator level="none" elapsedMinutes={0} />,
    );
    expect(screen.queryByRole('status')).toBeNull();
    const steps = [
        { level: 'notice', minutes: 5, live: 'polite' },
        { level: 'notice', minutes: 6, live: 'off' },
        { level: 'warning', minutes: 10, live: 'polite' },
        { level: 'warning', minutes: 11, live: 'off' },
    ] as const;
    for (const { level, minutes, live } of steps) {
        rerender(
            <UnsavedChangesIndicator level={level} elapsedMinutes={minutes} />,
        );
        expect(screen.getByRole('status').getAttribute('aria-live')).toBe(live);
    }
    rerender(<UnsavedChangesIndicator level="none" elapsedMinutes={11} />);
    expect(screen.queryByRole('status')).toBeNull();
    rerender(<UnsavedChangesIndicator level="notice" elapsedMinutes={12} />);
    expect(screen.getByRole('status').getAttribute('aria-live')).toBe('polite');
});

test('asks _t for both strings with their keys', () => {
    vi.stubGlobal('ss', {
        i18n: {
            _t: (key: string, fallback: string) => `${key}|${fallback}`,
        },
    });
    render(<UnsavedChangesIndicator level="notice" elapsedMinutes={3} />);
    expect(screen.getByRole('status').getAttribute('title')).toBe(
        'Admin.UNSAVED_CHANGES_FULL|Unsaved changes: 3 mins',
    );
    expect(screen.getByText('Admin.UNSAVED_CHANGES_SHORT|3 mins')).toBeTruthy();
});

test('the default export appears once the notice time passes', () => {
    vi.useFakeTimers();
    render(<WrappedIndicator isDirty minutes={{ notice: 5, warning: 10 }} />);
    expect(screen.queryByRole('status')).toBeNull();
    act(() => {
        vi.advanceTimersByTime(5 * 60000);
    });
    const status = screen.getByRole('status');
    expect(status.classList.contains('unsaved-changes-indicator--notice')).toBe(
        true,
    );
    expect(status.getAttribute('title')).toBe('Unsaved changes: 5 mins');
});
