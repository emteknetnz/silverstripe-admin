import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { apiCallFinished, apiCallStarted, inFlight } from '../../../lib/probe';
import { AdminShell } from '../AdminShell';

const drain = () => {
    while (inFlight() > 0) {
        apiCallFinished();
    }
};

let root: HTMLDivElement;

beforeEach(() => {
    drain();
    root = document.createElement('div');
    root.id = 'shell-root';
    document.body.appendChild(root);
});

afterEach(() => {
    drain();
    root.remove();
});

test('AdminShell rendered alone shows one empty main and marks nothing', () => {
    render(<AdminShell />);
    const mains = screen.getAllByRole('main');
    expect(mains).toHaveLength(1);
    expect(mains[0]?.textContent).toBe('');
    expect(document.querySelector('[data-ss-ready]')).toBeNull();
});

test('the shell is ready at once when no API call is in flight', () => {
    render(<AdminShell />, { container: root });
    expect(root.getAttribute('data-ss-ready')).toBe('true');
});

test('the shell is not ready while an API call is in flight, and is ready after it finishes', () => {
    apiCallStarted();
    render(<AdminShell />, { container: root });
    expect(root.hasAttribute('data-ss-ready')).toBe(false);
    act(() => {
        apiCallFinished();
    });
    expect(root.getAttribute('data-ss-ready')).toBe('true');
});

test('a shell unmounted before the call finishes never marks the root ready', () => {
    apiCallStarted();
    const { unmount } = render(<AdminShell />, { container: root });
    unmount();
    act(() => {
        apiCallFinished();
    });
    expect(root.hasAttribute('data-ss-ready')).toBe(false);
});
