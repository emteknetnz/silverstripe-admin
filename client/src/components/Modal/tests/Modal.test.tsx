import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import Modal from '../Modal';

const contentText = 'My Content';
const titleText = 'Hello World!';

const stubStrings = () => {
    const stub = vi.fn((key: string) => `[${key}]`);
    vi.stubGlobal('ss', { i18n: { _t: stub } });
    return stub;
};

const baseProps = () => ({
    isOpen: true,
    className: 'my-modal',
    modalClassName: 'my-modal-dialog',
    size: 'sm' as const,
    onClosed: vi.fn(),
    title: titleText as string | boolean | { html: string },
    showCloseButton: true,
});

const printProps = (name: string) => {
    const PrintProps = (
        props: { children?: ReactNode } & Record<string, unknown>,
    ) => {
        const { children, ...rest } = props;
        return (
            <div>
                {name}
                <ul>
                    {Object.entries(rest).map(([key, value]) => {
                        const line = `${key}: ${String(value)}`;
                        return <li key={key}>{line}</li>;
                    })}
                </ul>
                <div>{children}</div>
            </div>
        );
    };
    return PrintProps;
};

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

test('renders an open dialog with its size, classes, heading, body and close button', () => {
    render(<Modal {...baseProps()}>{contentText}</Modal>);
    const dialog = screen.getByRole('dialog');
    expect(dialog.style.getPropertyValue('display')).toBe('block');
    expect(dialog.classList.contains('modal')).toBe(true);
    expect(dialog.classList.contains('my-modal-dialog')).toBe(true);
    expect(screen.getByRole('document').classList.contains('modal-sm')).toBe(
        true,
    );
    expect(screen.getByRole('heading').textContent).toContain(titleText);
    expect(screen.getByText(contentText)).toBeTruthy();
    const close = screen.getByRole('button', { name: 'Close' });
    expect(close.getAttribute('title')).toBe('Close');
});

test('renders an HTML title as text only', () => {
    render(
        <Modal {...baseProps()} title={{ html: '<h1>My HTML Title</h1>' }}>
            {contentText}
        </Modal>,
    );
    const text = screen.getByRole('heading').textContent ?? '';
    expect(text).toContain('My HTML Title');
    expect(text).not.toContain('<h1>');
});

test('the header close button calls onClosed', async () => {
    const props = baseProps();
    render(<Modal {...props}>{contentText}</Modal>);
    await userEvent
        .setup()
        .click(screen.getByRole('button', { name: 'Close' }));
    expect(props.onClosed).toHaveBeenCalled();
});

test('a closed Modal renders no body', () => {
    render(
        <Modal {...baseProps()} isOpen={false}>
            {contentText}
        </Modal>,
    );
    expect(screen.queryByText(contentText)).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
});

test('custom ModalComponent and ModalHeaderComponent receive the props', () => {
    render(
        <Modal
            {...baseProps()}
            ModalComponent={printProps('Custom Modal Component')}
            ModalHeaderComponent={printProps('Custom Modal Header Component')}
        >
            {contentText}
        </Modal>,
    );
    for (const text of [
        'Custom Modal Component',
        'isOpen: true',
        'className: my-modal',
        'modalClassName: my-modal-dialog',
        'size: sm',
        'Custom Modal Header Component',
        `title: ${titleText}`,
        contentText,
    ]) {
        expect(screen.getByText(text)).toBeTruthy();
    }
});

test('title false with showCloseButton renders a plain close button that calls onClosed', async () => {
    const props = baseProps();
    render(
        <Modal {...props} title={false}>
            {contentText}
        </Modal>,
    );
    expect(screen.queryByRole('heading')).toBeNull();
    const button = screen.getByRole('button', { name: 'Close' });
    expect(button.className).toBe('btn-close modal__close-button');
    expect(button.getAttribute('type')).toBe('button');
    await userEvent.setup().click(button);
    expect(props.onClosed).toHaveBeenCalledTimes(1);
});

test.each([
    {
        name: 'showCloseButton is false',
        props: { showCloseButton: false },
    },
    {
        name: 'onClosed is missing',
        props: { showCloseButton: true, onClosed: undefined },
    },
])('title false renders no close button when $name', ({ props }) => {
    render(
        <Modal {...baseProps()} title={false} {...props}>
            {contentText}
        </Modal>,
    );
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.getByText(contentText)).toBeTruthy();
});

test('the plain close button asks _t for Admin.CLOSE', () => {
    const stub = stubStrings();
    render(
        <Modal {...baseProps()} title={false}>
            {contentText}
        </Modal>,
    );
    expect(screen.getByRole('button', { name: '[Admin.CLOSE]' })).toBeTruthy();
    expect(stub).toHaveBeenCalledWith('Admin.CLOSE', 'Close');
});
