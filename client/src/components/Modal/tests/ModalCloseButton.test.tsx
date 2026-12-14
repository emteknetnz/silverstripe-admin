import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import ModalCloseButton from '../ModalCloseButton';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

test('renders a labelled close button that calls onClosed', async () => {
    const onClosed = vi.fn();
    render(<ModalCloseButton onClosed={onClosed} classNames="extra" />);
    const button = screen.getByRole('button', { name: 'Close' });
    expect(button.getAttribute('title')).toBe('Close');
    expect(button.getAttribute('aria-label')).toBe('Close');
    for (const name of [
        'btn',
        'btn-close',
        'btn--icon-xl',
        'btn--no-text',
        'modal__close-button',
        'extra',
    ]) {
        expect(button.classList.contains(name)).toBe(true);
    }
    const spans = button.querySelectorAll('span');
    expect(spans).toHaveLength(1);
    expect(spans[0].className).toBe('btn__icon font-icon-cancel');
    expect(button.textContent).toBe('');
    await userEvent.setup().click(button);
    expect(onClosed).toHaveBeenCalledTimes(1);
});

test('asks _t for Admin.CLOSE', () => {
    const stub = vi.fn(() => 'Schließen');
    vi.stubGlobal('ss', { i18n: { _t: stub } });
    render(<ModalCloseButton onClosed={() => {}} />);
    expect(
        screen.getByRole('button', { name: 'Schließen' }).getAttribute('title'),
    ).toBe('Schließen');
    expect(stub).toHaveBeenCalledWith('Admin.CLOSE', 'Close');
});
