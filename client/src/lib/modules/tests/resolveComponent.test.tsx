/* eslint-disable react/jsx-no-literals, no-restricted-syntax -- test text, not user-facing strings */
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ComponentType } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { expectConsole } from '../../../../../../../../tests/setup/console-guard';
import {
  clickOpen,
  closeButton,
  mountShell,
  noDialog,
  openButton,
  waitForFocusIn,
} from '../../../containers/AdminShell/tests/modalHostHarness';
import { loadModule } from '../moduleLoader';
import { resolveComponent } from '../resolveComponent';

const KNOWN = 'App\\Dialogs\\KnownDialog';
const ONE = 'App\\Dialogs\\OneDialog';
const TWIN = 'App\\Dialogs\\TwinDialog';
const OTHER = 'App\\Dialogs\\OtherDialog';
const FAILED = 'This component could not be loaded.';
const DIALOG_FAILED = 'This dialog could not be shown.';
const DIST = '/_resources/app/client/dist';

type Loaded = { default: unknown };

const setBoot = (text: string) => {
  document.getElementById('ss-boot')?.remove();
  const payload = document.createElement('script');
  payload.type = 'application/json';
  payload.id = 'ss-boot';
  payload.textContent = text;
  document.head.append(payload);
};

const setRegistry = (registry: Record<string, string>) =>
  setBoot(JSON.stringify({ apiUrl: '/admin/api', routerBase: '/admin', registry }));

afterEach(() => {
  cleanup();
  document.getElementById('ss-boot')?.remove();
  vi.unstubAllGlobals();
});

const defer = () => {
  let resolve: (value: Loaded) => void = () => {};
  let reject: (error: unknown) => void = () => {};
  const promise = new Promise<Loaded>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

// resolveComponent() takes no importer, so the module cache is filled first
const seedFile = (url: string, file: Promise<Loaded>) => {
  loadModule(url, () => file).catch(() => {});
};

/** Registers the class with a file of its own, which stays loading until the test settles it */
const holdFile = (className: string, fileName: string) => {
  const url = `${DIST}/${fileName}`;
  setRegistry({ [className]: url });
  const held = defer();
  seedFile(url, held.promise);
  return { url, ...held };
};

const settle = (file: ReturnType<typeof defer>, run: () => void) =>
  act(async () => {
    run();
    await file.promise.catch(() => {});
  });

const resolveKnown = (className: string) => {
  const component = resolveComponent(className);
  expect(component).not.toBeNull();
  return component!;
};

const Labelled = ({ label }: { label: string }) => <p>{label}</p>;

const Loadable = () => <p>Loaded at last</p>;

const Counter = () => {
  const [count, setCount] = useState(0);
  return (
    <button type="button" onClick={() => setCount(count + 1)}>
      Count: {count}
    </button>
  );
};

const Thrower = (): never => {
  throw new Error('render boom');
};

const Chooser = ({ label, onClose }: { label: string; onClose: () => void }) => (
  <>
    <p>{label}</p>
    <button type="button" onClick={onClose}>
      Done
    </button>
  </>
);

// openModal() types its component by the props, which need onClose
const asDialog = (Component: ComponentType<Record<string, unknown>>) => {
  const Dialog = (props: Record<string, unknown>) => <Component {...props} />;
  return Dialog;
};

const expectFailure = (fileName: string) => {
  expectConsole('error', fileName);
  expectConsole('error', /The above error occurred/);
};

test('a known class shows "Loading..." and then its file, and takes new props', async () => {
  const file = holdFile(KNOWN, 'known-dialog.js');
  const Known = resolveKnown(KNOWN);
  const view = (label: string) => (
    <>
      <input aria-label="Beside" />
      <Known label={label} />
    </>
  );
  const { rerender } = render(view('First label'));
  const beside = screen.getByRole('textbox', { name: 'Beside' });
  act(() => beside.focus());
  expect(screen.getByText('Loading...')).toBeTruthy();
  expect(screen.queryByText('First label')).toBeNull();
  await settle(file, () => file.resolve({ default: Labelled }));
  expect(await screen.findByText('First label')).toBeTruthy();
  expect(screen.queryByText('Loading...')).toBeNull();
  expect(document.activeElement).toBe(beside);
  rerender(view('Second label'));
  expect(screen.getByText('Second label')).toBeTruthy();
  expect(screen.queryByText('First label')).toBeNull();
});

test.each(['App\\Dialogs\\UnknownDialog', 'app\\dialogs\\knowndialog', 'toString'])(
  'a class that is not in the registry gives null: %s',
  (className) => {
    setRegistry({ [KNOWN]: `${DIST}/registered-dialog.js` });
    expect(resolveComponent(className)).toBeNull();
    expect(resolveComponent(KNOWN)).not.toBeNull();
  },
);

test.each([
  { name: 'no element', text: null },
  { name: 'null', text: 'null' },
  { name: 'a string', text: '"text"' },
  { name: 'an array', text: '[]' },
  { name: 'no registry', text: '{}' },
  { name: 'a null registry', text: '{"registry":null}' },
  { name: 'a string registry', text: '{"registry":"text"}' },
  { name: 'a URL that is no string', text: '{"registry":{"App\\\\Dialogs\\\\KnownDialog":5}}' },
])('no usable payload gives null: $name', ({ text }) => {
  if (text !== null) {
    setBoot(text);
  }
  expect(resolveComponent(KNOWN)).toBeNull();
});

test('one URL gives one component object, and the payload is read on each call', () => {
  const shared = `${DIST}/one-dialog.js`;
  const other = `${DIST}/other-dialog.js`;
  setRegistry({ [ONE]: shared, [TWIN]: shared, [OTHER]: other });
  const one = resolveKnown(ONE);
  const otherComponent = resolveKnown(OTHER);
  expect(resolveComponent(ONE)).toBe(one);
  expect(resolveComponent(TWIN)).toBe(one);
  expect(otherComponent).not.toBe(one);
  setRegistry({ [ONE]: other, [TWIN]: shared, [OTHER]: other });
  expect(resolveComponent(ONE)).toBe(otherComponent);
});

test('a parent that renders again keeps the state of the component', async () => {
  const className = 'App\\Dialogs\\CounterDialog';
  const file = holdFile(className, 'counter-dialog.js');
  file.resolve({ default: Counter });
  const Parent = () => {
    const [renders, setRenders] = useState(1);
    const Resolved = resolveKnown(className);
    // The call during the render is what this test is about
    /* eslint-disable react-hooks/static-components */
    return (
      <>
        <button type="button" onClick={() => setRenders(renders + 1)}>
          Render again
        </button>
        <p>Renders: {renders}</p>
        <Resolved />
      </>
    );
    /* eslint-enable react-hooks/static-components */
  };
  const user = userEvent.setup();
  render(<Parent />);
  await user.click(await screen.findByRole('button', { name: 'Count: 0' }));
  await user.click(screen.getByRole('button', { name: 'Render again' }));
  expect(screen.getByText('Renders: 2')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Count: 1' })).toBeTruthy();
});

test('a file that fails shows the alert, and loads on a new mount', async () => {
  expectFailure('broken-dialog.js');
  const file = holdFile(KNOWN, 'broken-dialog.js');
  const Broken = resolveKnown(KNOWN);
  const view = (
    <>
      <p>Neighbour</p>
      <Broken />
    </>
  );
  const first = render(view);
  await settle(file, () => file.reject(new Error('no such file')));
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toBe(FAILED);
  expect(screen.getByText('Neighbour')).toBeTruthy();
  first.unmount();
  seedFile(file.url, Promise.resolve({ default: Loadable }));
  render(view);
  expect(await screen.findByText('Loaded at last')).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
});

test('a component that throws shows the alert', async () => {
  expectFailure('throwing-dialog.js');
  const file = holdFile(KNOWN, 'throwing-dialog.js');
  file.resolve({ default: Thrower });
  const Throwing = resolveKnown(KNOWN);
  render(
    <>
      <p>Neighbour</p>
      <Throwing />
    </>,
  );
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toBe(FAILED);
  expect(screen.getByText('Neighbour')).toBeTruthy();
});

test('a file that arrives after the component is gone does nothing', async () => {
  const file = holdFile(KNOWN, 'late-dialog.js');
  const Late = resolveKnown(KNOWN);
  const first = render(<Late />);
  first.unmount();
  await settle(file, () => file.resolve({ default: Loadable }));
  render(<Late />);
  expect(await screen.findByText('Loaded at last')).toBeTruthy();
});

test('a dialog of openModal() shows the component, and it can close the dialog', async () => {
  const file = holdFile(KNOWN, 'chooser-dialog.js');
  const Resolved = resolveKnown(KNOWN);
  const shell = mountShell(
    asDialog(Resolved),
    { label: 'Dialog label' },
    { title: 'Choose a file' },
  );
  const dialog = await clickOpen(shell, 'Choose a file');
  await waitForFocusIn(dialog);
  const focused = document.activeElement;
  expect(within(dialog).getByText('Loading...')).toBeTruthy();
  await settle(file, () => file.resolve({ default: Chooser }));
  expect(await within(dialog).findByText('Dialog label')).toBeTruthy();
  expect(document.activeElement).toBe(focused);
  await shell.user.click(within(dialog).getByRole('button', { name: 'Done' }));
  await noDialog();
  await waitFor(() => expect(document.activeElement).toBe(openButton()));
});

test('a file that fails inside a dialog leaves a dialog that closes', async () => {
  expectFailure('failing-dialog.js');
  const file = holdFile(KNOWN, 'failing-dialog.js');
  const Failing = resolveKnown(KNOWN);
  const shell = mountShell(asDialog(Failing), {}, { title: 'Choose a file' });
  const dialog = await clickOpen(shell, 'Choose a file');
  await settle(file, () => file.reject(new Error('no such file')));
  const alert = await within(dialog).findByRole('alert');
  expect(alert.textContent).toBe(FAILED);
  expect(screen.queryByText(DIALOG_FAILED)).toBeNull();
  await shell.user.click(closeButton(dialog));
  await noDialog();
});
