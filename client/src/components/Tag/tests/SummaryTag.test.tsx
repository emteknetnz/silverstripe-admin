import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import SummaryTag from '../SummaryTag';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

test('shows a count and a filter icon and reports clicks', () => {
    const onClick = vi.fn();
    render(<SummaryTag count={5} onClick={onClick} />);
    const button = screen.getByRole('button');
    expect(button.textContent?.trim()).toBe('5');
    expect(button.classList.contains('tag-component')).toBe(true);
    expect(
        button
            .querySelector('span.font-icon-sliders')
            ?.getAttribute('aria-label'),
    ).toBe('filters');
    expect(screen.queryByRole('button', { name: 'Remove Tag' })).toBeNull();
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
});

test('uses the label for the icon and never shows a delete button', () => {
    render(<SummaryTag count={2} label="items" deletable />);
    expect(
        screen
            .getByRole('button')
            .querySelector('span.font-icon-sliders')
            ?.getAttribute('aria-label'),
    ).toBe('items');
    expect(screen.queryByRole('button', { name: 'Remove Tag' })).toBeNull();
});
