import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import FormAlert from '../FormAlert';

const message = 'Message';
const testText = 'Test';
const dismiss = 'Dismiss';
const customMessage = 'Custom message';
const textFromObject = 'Text from object';
const htmlValue = '<p><strong>Bold text</strong></p><ul><li>Item 1</li></ul>';
const boldText = 'Bold text';
const itemText = 'Item 1';
const reactText = 'React content';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

test.each([
    { type: 'good', colour: 'success' },
    { type: 'success', colour: 'success' },
    { type: 'info', colour: 'info' },
    { type: 'warn', colour: 'warning' },
    { type: 'warning', colour: 'warning' },
    { type: 'danger', colour: 'danger' },
    { type: 'error', colour: 'danger' },
    { type: 'unknown', colour: 'danger' },
    { type: undefined, colour: 'danger' },
])('maps the type $type to the alert colour $colour', ({ type, colour }) => {
    render(<FormAlert type={type} value={message} />);
    expect(
        screen.getByRole('alert').classList.contains(`alert-${colour}`),
    ).toBe(true);
});

test('adds message-box classes named after the type', () => {
    const { unmount } = render(<FormAlert type="success" value={message} />);
    const typed = screen.getByRole('alert');
    expect(typed.classList.contains('message-box')).toBe(true);
    expect(typed.classList.contains('message-box--success')).toBe(true);
    unmount();
    render(<FormAlert value={message} />);
    const untyped = screen.getByRole('alert');
    expect(untyped.classList.contains('message-box')).toBe(true);
    expect(untyped.classList.contains('message-box--no-type')).toBe(true);
});

test('puts className and extraClass on the alert', () => {
    render(
        <FormAlert
            type="warning"
            value={message}
            className="custom"
            extraClass="extra"
        />,
    );
    const alert = screen.getByRole('alert');
    for (const name of [
        'message-box',
        'message-box--warning',
        'custom',
        'extra',
    ]) {
        expect(alert.classList.contains(name)).toBe(true);
    }
});

test('shows a plain string value', () => {
    render(<FormAlert value={customMessage} />);
    const alert = screen.getByRole('alert');
    expect(alert.contains(screen.getByText(customMessage))).toBe(true);
    expect(alert.classList.contains('alert-danger')).toBe(true);
});

test('shows the text of a text value', () => {
    render(<FormAlert value={{ text: textFromObject }} />);
    expect(
        screen.getByRole('alert').contains(screen.getByText(textFromObject)),
    ).toBe(true);
});

test('renders the markup of an html value', () => {
    render(<FormAlert value={{ html: htmlValue }} />);
    const alert = screen.getByRole('alert');
    const bold = screen.getByText(boldText);
    expect(bold.tagName).toBe('STRONG');
    expect(alert.contains(bold)).toBe(true);
    const item = screen.getByRole('listitem');
    expect(item.textContent).toBe(itemText);
    expect(alert.contains(item)).toBe(true);
});

test('renders a react value', () => {
    render(<FormAlert value={{ react: <span>{reactText}</span> }} />);
    const content = screen.getByText(reactText);
    expect(content.tagName).toBe('SPAN');
    expect(screen.getByRole('alert').contains(content)).toBe(true);
});

test('shows an empty alert for an empty string', () => {
    render(<FormAlert value="" />);
    expect(screen.getByRole('alert').textContent).toBe('');
});

test('renders nothing for a null value', () => {
    const { container } = render(<FormAlert value={null} />);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(container.innerHTML).toBe('');
});

test('renders nothing for a missing value', () => {
    const { container } = render(<FormAlert />);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(container.innerHTML).toBe('');
});

test('does not accept a number as a value', () => {
    // @ts-expect-error a number is not an accepted value
    const element = <FormAlert value={42} />;
    expect(element).toBeTruthy();
});

test.each([
    { name: 'visible is true', visible: true, isShown: true },
    { name: 'visible is not given', visible: undefined, isShown: true },
    { name: 'visible is false', visible: false, isShown: false },
])('obeys visible when $name', ({ visible, isShown }) => {
    render(<FormAlert value={testText} visible={visible} />);
    expect(screen.queryByRole('alert') !== null).toBe(isShown);
});

test.each([
    { name: 'no closeLabel', closeLabel: undefined },
    { name: 'an empty closeLabel', closeLabel: '' },
])('has no close button with $name', ({ closeLabel }) => {
    render(<FormAlert value={testText} closeLabel={closeLabel} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(
        screen.getByRole('alert').classList.contains('alert-dismissible'),
    ).toBe(false);
});

test('names the close button with closeLabel', () => {
    render(<FormAlert value={testText} closeLabel={dismiss} />);
    expect(screen.getByRole('button', { name: dismiss })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    expect(
        screen.getByRole('alert').classList.contains('alert-dismissible'),
    ).toBe(true);
});

test('calls onClosed from the close button and leaves the alert to the caller', async () => {
    const onClosed = vi.fn();
    render(
        <FormAlert value={testText} closeLabel={dismiss} onClosed={onClosed} />,
    );
    await userEvent
        .setup()
        .click(screen.getByRole('button', { name: dismiss }));
    expect(onClosed).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert')).toBeTruthy();
});

test('hides the alert from the close button when there is no onClosed', async () => {
    render(<FormAlert value={testText} closeLabel={dismiss} />);
    await userEvent
        .setup()
        .click(screen.getByRole('button', { name: dismiss }));
    await waitFor(() => {
        expect(screen.queryByRole('alert')).toBeNull();
    });
});
