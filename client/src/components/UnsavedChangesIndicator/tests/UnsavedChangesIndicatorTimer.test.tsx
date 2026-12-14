import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import UnsavedChangesIndicatorTimer from '../UnsavedChangesIndicatorTimer';

type Minutes = { notice?: number; warning?: number };

const Probe = ({
    level,
    elapsedMinutes,
}: {
    level: string;
    elapsedMinutes: number;
}) => {
    const text = `level=${level} mins=${elapsedMinutes}`;
    return <span>{text}</span>;
};

const defaultMinutes: Minutes = { notice: 5, warning: 10 };

const timer = (isDirty: boolean, minutes: Minutes = defaultMinutes) => (
    <UnsavedChangesIndicatorTimer
        isDirty={isDirty}
        minutes={minutes}
        UnsavedChangesIndicatorComponent={Probe}
    />
);

const advance = (ms: number) => {
    act(() => {
        vi.advanceTimersByTime(ms);
    });
};

const minute = 60000;

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

test('stays at level none while not dirty', () => {
    render(timer(false));
    expect(screen.getByText('level=none mins=0')).toBeTruthy();
    advance(10 * minute);
    expect(screen.getByText('level=none mins=0')).toBeTruthy();
});

test('reaches notice at the notice minute and warning at the warning minute', () => {
    render(timer(true));
    expect(screen.getByText('level=none mins=0')).toBeTruthy();
    advance(5 * minute - 1000);
    expect(screen.getByText('level=none mins=4')).toBeTruthy();
    advance(1000);
    expect(screen.getByText('level=notice mins=5')).toBeTruthy();
    advance(5 * minute);
    expect(screen.getByText('level=warning mins=10')).toBeTruthy();
});

test('rounds elapsed minutes down', () => {
    render(timer(true));
    for (const [ms, text] of [
        [5 * minute, 'level=notice mins=5'],
        [minute, 'level=notice mins=6'],
        [minute / 2, 'level=notice mins=6'],
        [minute / 2, 'level=notice mins=7'],
    ] as const) {
        advance(ms);
        expect(screen.getByText(text)).toBeTruthy();
    }
});

test('resets when pristine and starts a new dirty session from zero', () => {
    const { rerender } = render(timer(true));
    advance(6 * minute);
    expect(screen.getByText('level=notice mins=6')).toBeTruthy();
    rerender(timer(false));
    expect(screen.getByText('level=none mins=0')).toBeTruthy();
    rerender(timer(true));
    expect(screen.getByText('level=none mins=0')).toBeTruthy();
    advance(4 * minute);
    expect(screen.getByText('level=none mins=4')).toBeTruthy();
    advance(minute);
    expect(screen.getByText('level=notice mins=5')).toBeTruthy();
});

type Step = [number, string];
type Case = { name: string; minutes: Minutes; steps: Step[] };

const cases: Case[] = [
    {
        name: 'notice is 0',
        minutes: { notice: 0, warning: 10 },
        steps: [
            [5 * minute, 'level=none mins=5'],
            [5 * minute, 'level=warning mins=10'],
        ],
    },
    {
        name: 'warning is 0',
        minutes: { notice: 5, warning: 0 },
        steps: [
            [5 * minute, 'level=notice mins=5'],
            [5 * minute, 'level=notice mins=10'],
        ],
    },
    {
        name: 'both are 0',
        minutes: { notice: 0, warning: 0 },
        steps: [[10 * minute, 'level=none mins=0']],
    },
];

test.each(cases)(
    'never fires a level whose threshold is 0 when $name',
    ({ minutes, steps }) => {
        render(timer(true, minutes));
        for (const [ms, text] of steps) {
            advance(ms);
            expect(screen.getByText(text)).toBeTruthy();
        }
    },
);

test('unmount clears the interval', () => {
    const { unmount } = render(timer(true));
    const before = vi.getTimerCount();
    unmount();
    expect(vi.getTimerCount()).toBe(before - 1);
    expect(() => advance(10 * minute)).not.toThrow();
});
