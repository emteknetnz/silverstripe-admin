import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import MobileMenuToggle from '../MobileMenuToggle';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

test('renders a closed toggle button', () => {
    render(
        <MobileMenuToggle
            isOpen={false}
            onClick={vi.fn()}
            controls="toggle-menu"
        />,
    );
    const button = screen.getByRole('button');
    expect(button.classList.contains('cms-mobile-menu-toggle')).toBe(true);
    expect(button.classList.contains('cms-mobile-menu-toggle--open')).toBe(
        false,
    );
    expect(button.getAttribute('type')).toBe('button');
    expect(button.getAttribute('href')).toBe('#toggle-mobile-menu');
    expect(button.getAttribute('aria-controls')).toBe('toggle-menu');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.querySelectorAll('span')).toHaveLength(4);
});

test('an open toggle, and a rerender from closed to open', () => {
    const onClick = vi.fn((event: { type: string }) => event);
    const { rerender } = render(
        <MobileMenuToggle
            isOpen={false}
            onClick={onClick}
            controls="toggle-menu"
        />,
    );
    const button = screen.getByRole('button');
    rerender(
        <MobileMenuToggle isOpen onClick={onClick} controls="toggle-menu" />,
    );
    expect(screen.getByRole('button')).toBe(button);
    expect(button.classList.contains('cms-mobile-menu-toggle--open')).toBe(
        true,
    );
    expect(button.getAttribute('aria-expanded')).toBe('true');
});

test('aria-controls defaults to an empty string', () => {
    render(<MobileMenuToggle isOpen={false} onClick={vi.fn()} />);
    expect(screen.getByRole('button').getAttribute('aria-controls')).toBe('');
});

test('a click calls onClick once with the click event and prevents the default', () => {
    const onClick = vi.fn((event: { type: string }) => event);
    render(
        <MobileMenuToggle
            isOpen={false}
            onClick={onClick}
            controls="toggle-menu"
        />,
    );
    // fireEvent returns false exactly when a handler called preventDefault()
    const result = fireEvent.click(screen.getByRole('button'));
    expect(result).toBe(false);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClick.mock.calls[0][0].type).toBe('click');
});
