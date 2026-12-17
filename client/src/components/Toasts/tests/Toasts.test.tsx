import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import Toasts from '../Toasts';

const toastOne = {
    id: 'one',
    text: 'Let us toast your success',
    type: 'success' as const,
    dismissed: false,
};
const toastTwo = {
    id: 'two',
    text: 'You have failed me for the last time',
    type: 'error' as const,
    dismissed: false,
};

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

const advance = (ms: number) => {
    act(() => {
        vi.advanceTimersByTime(ms);
    });
};

const renderOne = () => {
    const onPause = vi.fn();
    const onResume = vi.fn();
    render(
        <Toasts
            toasts={[toastOne]}
            onDismiss={vi.fn()}
            onPause={onPause}
            onResume={onResume}
        />,
    );
    const target = screen
        .getByText('Let us toast your success')
        .closest('.toast');
    if (!target) {
        throw new Error('The toast element was not rendered');
    }
    return { target, onPause, onResume };
};

test('renders an empty polite live region for no toasts', () => {
    const { container } = render(
        <Toasts
            toasts={[]}
            onDismiss={vi.fn()}
            onPause={vi.fn()}
            onResume={vi.fn()}
        />,
    );
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    const root = container.firstElementChild;
    if (!root) {
        throw new Error('The toasts element was not rendered');
    }
    expect(root.classList.contains('toasts')).toBe(true);
    expect(root.getAttribute('aria-live')).toBe('polite');
    expect(root.getAttribute('aria-atomic')).toBe('true');
    const wrappers = root.querySelectorAll('.toasts__wrapper');
    expect(wrappers).toHaveLength(1);
    expect(wrappers[0].children).toHaveLength(0);
});

test('renders one toast per entry and dismisses by id', () => {
    const onDismiss = vi.fn();
    const props = { onDismiss, onPause: vi.fn(), onResume: vi.fn() };
    const first = render(<Toasts toasts={[toastOne]} {...props} />);
    expect(
        screen
            .getByText('Let us toast your success')
            .closest('.toast')
            ?.classList.contains('toast--success'),
    ).toBe(true);
    const single = screen.getAllByRole('button', { name: 'Dismiss' });
    expect(single).toHaveLength(1);
    fireEvent.click(single[0]);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledWith('one');
    first.unmount();

    const secondDismiss = vi.fn();
    render(
        <Toasts
            toasts={[toastOne, toastTwo]}
            {...props}
            onDismiss={secondDismiss}
        />,
    );
    const buttons = screen.getAllByRole('button', { name: 'Dismiss' });
    expect(buttons).toHaveLength(2);
    expect(
        screen
            .getByText('You have failed me for the last time')
            .closest('.toast')
            ?.classList.contains('toast--error'),
    ).toBe(true);
    fireEvent.click(buttons[1]);
    expect(secondDismiss).toHaveBeenCalledTimes(1);
    expect(secondDismiss).toHaveBeenCalledWith('two');
});

test.each([
    { event: 'mouseEnter', pauses: true },
    { event: 'focus', pauses: true },
    { event: 'mouseLeave', pauses: false },
    { event: 'blur', pauses: false },
] as const)('$event fires its callback 100 ms later', ({ event, pauses }) => {
    const { target, onPause, onResume } = renderOne();
    const fired = pauses ? onPause : onResume;
    const other = pauses ? onResume : onPause;
    fireEvent[event](target);
    expect(fired).not.toHaveBeenCalled();
    advance(99);
    expect(fired).not.toHaveBeenCalled();
    advance(1);
    expect(fired).toHaveBeenCalledTimes(1);
    expect(other).not.toHaveBeenCalled();
});

test('a new event cancels the pending one', () => {
    const { target, onPause, onResume } = renderOne();
    fireEvent.focus(target);
    advance(75);
    fireEvent.blur(target);
    advance(75);
    expect(onPause).not.toHaveBeenCalled();
    expect(onResume).not.toHaveBeenCalled();
    fireEvent.mouseEnter(target);
    advance(75);
    expect(onPause).not.toHaveBeenCalled();
    expect(onResume).not.toHaveBeenCalled();
    advance(25);
    expect(onPause).toHaveBeenCalledTimes(1);
    expect(onResume).not.toHaveBeenCalled();
    advance(1000);
    expect(onPause).toHaveBeenCalledTimes(1);
    expect(onResume).not.toHaveBeenCalled();
});
