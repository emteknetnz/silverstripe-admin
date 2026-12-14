import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import SearchToggle, { Component } from '../SearchToggle';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

test('renders a labelled search button and reports clicks', () => {
    const onToggle = vi.fn();
    render(<SearchToggle onToggle={onToggle} />);
    const button = screen.getByRole('button', { name: 'Show search' });
    expect(button.tagName).toBe('BUTTON');
    expect(button.getAttribute('title')).toBe('Show search');
    for (const name of ['btn--no-text', 'search-toggle', 'btn--icon-lg']) {
        expect(button.classList.contains(name)).toBe(true);
    }
    expect(button.classList.contains('search-toggle__active')).toBe(false);
    expect(button.querySelector('span.font-icon-search')).not.toBeNull();
    expect(
        screen.getByText('Show search').classList.contains('visually-hidden'),
    ).toBe(true);
    fireEvent.click(button);
    expect(onToggle).toHaveBeenCalledTimes(1);
});

test('marks the button active when toggled', () => {
    render(<SearchToggle onToggle={vi.fn()} toggled />);
    expect(
        screen
            .getByRole('button', { name: 'Show search' })
            .classList.contains('search-toggle__active'),
    ).toBe(true);
});

test('exports the component as Component', () => {
    expect(Component).toBe(SearchToggle);
});
