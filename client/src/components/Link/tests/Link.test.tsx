import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import Link from '../Link';
const pagesText = 'Pages';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const Location = () => <p>{useLocation().pathname}</p>;

test('renders a plain anchor outside a router', () => {
    render(
        <Link href="/admin/pages" className="extra">
            {pagesText}
        </Link>,
    );
    const link = screen.getByRole('link', { name: 'Pages' });
    expect(link.getAttribute('href')).toBe('/admin/pages');
    expect(link.classList.contains('extra')).toBe(true);
    expect(link.hasAttribute('to')).toBe(false);
});

test('navigates in the router when inside one', async () => {
    render(
        <MemoryRouter
            initialEntries={['/']}
            future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
            <Location />
            <Link href="/admin/pages">{pagesText}</Link>
        </MemoryRouter>,
    );
    const link = screen.getByRole('link', { name: 'Pages' });
    expect(link.getAttribute('href')).toBe('/admin/pages');
    expect(screen.getByText('/')).toBeTruthy();
    await userEvent.setup().click(link);
    expect(screen.getByText('/admin/pages').tagName).toBe('P');
});
