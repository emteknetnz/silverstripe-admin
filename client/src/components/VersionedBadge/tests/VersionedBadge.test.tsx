import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import VersionedBadge, { statuses } from '../VersionedBadge';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

test('renders the title-cased status with its classes when there is no window.ss', () => {
    render(<VersionedBadge status="draft" className="extra" />);
    const element = screen.getByText('Draft');
    expect(element.tagName).toBe('SPAN');
    expect(element.className).toBe(
        'extra versioned-badge versioned-badge--draft badge badge-default text-bg-default',
    );
});

test('has only its own and the badge classes with no className', () => {
    render(<VersionedBadge status="live" />);
    expect(screen.getByText('Live').className).toBe(
        'versioned-badge versioned-badge--live badge badge-default text-bg-default',
    );
});

test('asks _t for ADMIN.<STATUS> and shows the translation', () => {
    const stub = vi.fn(() => 'Geändert');
    vi.stubGlobal('ss', { i18n: { _t: stub } });
    render(<VersionedBadge status="modified" />);
    expect(
        screen
            .getByText('Geändert')
            .classList.contains('versioned-badge--modified'),
    ).toBe(true);
    expect(stub).toHaveBeenCalledWith('ADMIN.MODIFIED', 'Modified');
});

test('exports its statuses unchanged', () => {
    expect(statuses).toEqual(['draft', 'modified', 'live', 'archived']);
});
