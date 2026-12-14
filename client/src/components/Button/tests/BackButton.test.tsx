import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import BackButton from '../BackButton';
const goBackText = 'Go back';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

test('renders an icon-only button labelled Back', () => {
    render(<BackButton />);
    const button = screen.getByRole('button', { name: 'Back' });
    for (const name of [
        'back-button',
        'btn--no-text',
        'btn',
        'btn-secondary',
    ]) {
        expect(button.classList.contains(name)).toBe(true);
    }
    expect(button.getAttribute('aria-label')).toBe('Back');
    expect(button.textContent).toBe('');
    const spans = button.querySelectorAll('span');
    expect(spans).toHaveLength(1);
    expect(spans[0].className).toBe('btn__icon font-icon-left-open-big');
});

test('takes className, icon, noText and children', async () => {
    const onClick = vi.fn();
    render(
        <BackButton
            className="extra"
            icon="up"
            noText={false}
            onClick={onClick}
        >
            {goBackText}
        </BackButton>,
    );
    const button = screen.getByRole('button', { name: 'Go back' });
    expect(button.classList.contains('extra')).toBe(true);
    expect(button.classList.contains('back-button')).toBe(true);
    expect(button.classList.contains('btn--no-text')).toBe(false);
    expect(button.hasAttribute('aria-label')).toBe(false);
    expect(button.textContent).toBe('Go back');
    expect(button.querySelector('span')?.className).toBe(
        'btn__icon font-icon-up',
    );
    await userEvent.setup().click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
});

test('asks _t for Admin.BACK', () => {
    const stub = vi.fn(() => 'Zurück');
    vi.stubGlobal('ss', { i18n: { _t: stub } });
    render(<BackButton />);
    expect(screen.getByRole('button', { name: 'Zurück' })).toBeTruthy();
    expect(stub).toHaveBeenCalledWith('Admin.BACK', 'Back');
});
