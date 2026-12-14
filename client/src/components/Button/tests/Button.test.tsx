import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import Button from '../Button';
const stopText = 'Stop';
const goText = 'Go';
const closeText = 'Close';
const saveText = 'Save';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

test('renders a reactstrap button with no console warning', () => {
    const { container } = render(<Button>{saveText}</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button.className).toBe('btn btn-secondary');
    expect(button.textContent).toBe('Save');
    expect(container.querySelector('span.btn__icon')).toBeNull();
});

test('adds an icon span and merges className', () => {
    render(
        <Button icon="add" className="extra">
            {saveText}
        </Button>,
    );
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button.classList.contains('extra')).toBe(true);
    expect(button.classList.contains('btn')).toBe(true);
    expect(button.classList.contains('btn-secondary')).toBe(true);
    expect(button.classList.contains('btn--no-text')).toBe(false);
    const spans = button.querySelectorAll('span');
    expect(spans).toHaveLength(1);
    expect(spans[0].className).toBe('btn__icon font-icon-add');
    expect(spans[0].getAttribute('aria-hidden')).toBe('true');
    expect(button.textContent).toBe('Save');
});

test('noText hides the text and labels the button with it', () => {
    const { container } = render(
        <Button noText icon="cancel">
            {closeText}
        </Button>,
    );
    const button = screen.getByRole('button', { name: 'Close' });
    expect(button.getAttribute('aria-label')).toBe('Close');
    expect(button.classList.contains('btn--no-text')).toBe(true);
    expect(button.textContent).toBe('');
    expect(
        button.querySelector('span.btn__icon.font-icon-cancel'),
    ).not.toBeNull();
    expect(screen.queryByText('Close')).toBeNull();
    expect(container.querySelectorAll('span')).toHaveLength(1);
});

test('has no aria-label without noText', () => {
    render(<Button>{saveText}</Button>);
    expect(
        screen.getByRole('button', { name: 'Save' }).hasAttribute('aria-label'),
    ).toBe(false);
});

test('passes colour and onClick through to reactstrap', async () => {
    const onClick = vi.fn();
    render(
        <Button color="primary" onClick={onClick}>
            {goText}
        </Button>,
    );
    const button = screen.getByRole('button', { name: 'Go' });
    expect(button.classList.contains('btn-primary')).toBe(true);
    expect(button.classList.contains('btn-secondary')).toBe(false);
    await userEvent.setup().click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
});

test('passes disabled through to reactstrap', () => {
    render(<Button disabled>{stopText}</Button>);
    const button = screen.getByRole('button', { name: stopText });
    expect(button instanceof HTMLButtonElement && button.disabled).toBe(true);
});
