import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import StatusBadge, { STATUSES } from '../StatusBadge';

afterEach(() => {
    cleanup();
});

test('renders the text with the class of its status', () => {
    render(<StatusBadge status="modified" text="Modified" />);
    const element = screen.getByText('Modified');
    expect(element.tagName).toBe('SPAN');
    expect(element.className).toBe('status-badge status-badge--modified');
    expect(element.getAttribute('title')).toBeNull();
});

test('has only the base class with no status, and shows its title', () => {
    const title = 'Links to another site';
    render(<StatusBadge text="External" title={title} />);
    const element = screen.getByText('External');
    expect(element.className).toBe('status-badge');
    expect(screen.getByTitle(title)).toBe(element);
});

test('exports its statuses unchanged', () => {
    expect(STATUSES).toEqual(['archived', 'draft', 'modified']);
});
