import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ReactNode } from 'react';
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
  const PrintProps = (props: { children?: ReactNode } & Record<string, unknown>) => {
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
  expect(screen.getByRole('document').classList.contains('modal-sm')).toBe(true);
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
  await userEvent.setup().click(screen.getByRole('button', { name: 'Close' }));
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

const OPEN = 'Open';

const OpenHarness = () => {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        {OPEN}
      </button>
      <Modal isOpen={isOpen} fade={false} title={titleText} onClosed={() => setOpen(false)}>
        {contentText}
      </Modal>
    </>
  );
};

// user-event sends keyCode 0 and reactstrap closes on keyCode 27, so the key press is fired by hand
const pressEscape = () =>
  fireEvent.keyUp(document.activeElement!, { key: 'Escape', code: 'Escape', keyCode: 27 });

const isFocusInsideDialog = () => screen.getByRole('dialog').contains(document.activeElement);

test('fade false renders the dialog without the fade class, and the default keeps it', () => {
  render(
    <Modal {...baseProps()} fade={false}>
      {contentText}
    </Modal>,
  );
  const withoutFade = screen.getByRole('dialog');
  expect(withoutFade.classList.contains('modal')).toBe(true);
  expect(withoutFade.classList.contains('fade')).toBe(false);
  cleanup();
  render(<Modal {...baseProps()}>{contentText}</Modal>);
  expect(screen.getByRole('dialog').classList.contains('fade')).toBe(true);
});

test('focus moved outside the open dialog is pulled back inside it', () => {
  const outsideLabel = 'Outside';
  const insideLabel = 'Inside';
  render(
    <>
      <button type="button">{outsideLabel}</button>
      <Modal {...baseProps()} fade={false}>
        <button type="button">{insideLabel}</button>
      </Modal>
    </>,
  );
  const outside = screen.getByRole('button', { name: 'Outside' });
  act(() => outside.focus());
  expect(document.activeElement).not.toBe(outside);
  expect(isFocusInsideDialog()).toBe(true);
});

test.each([
  { name: 'no fade prop', props: {}, fade: 'true' },
  { name: 'fade false', props: { fade: false }, fade: 'false' },
])(
  'a custom ModalComponent receives fade, trapFocus and returnFocusAfterClose with $name',
  ({ props, fade }) => {
    render(
      <Modal {...baseProps()} {...props} ModalComponent={printProps('Custom Modal Component')}>
        {contentText}
      </Modal>,
    );
    for (const text of [`fade: ${fade}`, 'trapFocus: true', 'returnFocusAfterClose: true']) {
      expect(screen.getByText(text)).toBeTruthy();
    }
  },
);

test('focus is inside the dialog once it opens', async () => {
  render(<OpenHarness />);
  const open = screen.getByRole('button', { name: OPEN });
  await userEvent.setup().click(open);
  expect(isFocusInsideDialog()).toBe(true);
  expect(document.activeElement).not.toBe(open);
});

test('Escape calls onClosed', () => {
  const props = baseProps();
  render(
    <Modal {...props} fade={false}>
      {contentText}
    </Modal>,
  );
  expect(isFocusInsideDialog()).toBe(true);
  pressEscape();
  expect(props.onClosed).toHaveBeenCalledTimes(1);
});

test('a click outside the dialog leaves it open with what the user typed', async () => {
  const user = userEvent.setup();
  const props = baseProps();
  render(
    <Modal {...props} fade={false}>
      <input aria-label={contentText} />
    </Modal>,
  );
  const input = screen.getByRole<HTMLInputElement>('textbox', { name: contentText });
  await user.type(input, 'Typed');
  await user.dblClick(screen.getByRole('dialog'));
  expect(props.onClosed).not.toHaveBeenCalled();
  expect(input.value).toBe('Typed');
});

test('focus returns to the trigger after the dialog closes', async () => {
  const user = userEvent.setup();
  render(<OpenHarness />);
  const open = screen.getByRole('button', { name: OPEN });
  await user.click(open);
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(open);
  });
});

test('the dialog is named by its title', () => {
  render(
    <Modal {...baseProps()} fade={false}>
      {contentText}
    </Modal>,
  );
  expect(screen.getByRole('dialog', { name: titleText })).toBeTruthy();
});

test('the focus trap leaves focus in a menu that TinyMCE puts on body, and takes it from elsewhere', () => {
  stubStrings();
  render(
    <Modal {...baseProps()} fade={false}>
      <button type="button">{contentText}</button>
    </Modal>,
  );
  const addOnBody = (className: string) => {
    const holder = document.createElement('div');
    holder.className = className;
    const button = document.createElement('button');
    holder.append(button);
    document.body.append(holder);
    return button;
  };
  const menuItem = addOnBody('tox-tinymce-aux');
  const elsewhere = addOnBody('elsewhere');

  act(() => menuItem.focus());
  expect(document.activeElement).toBe(menuItem);
  act(() => elsewhere.focus());
  expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);

  menuItem.parentElement?.remove();
  elsewhere.parentElement?.remove();
});
