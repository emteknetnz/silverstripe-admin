import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { flush } from '../../../esm/tests/shellHarness';
import { FormStateProvider } from '../FormStateProvider';
import { useField, useSubmitHold } from '../hooks';
import { ReactHookFormAdapter } from '../ReactHookFormAdapter';
import { TanstackFormAdapter } from '../TanstackFormAdapter';
import {
  DEFAULTS,
  SUBMIT,
  change,
  click,
  expectValue,
  renderForm,
  see,
  submitMock,
  submitted,
} from './harness';

afterEach(cleanup);

const adapters = [
  { library: 'React Hook Form', adapter: ReactHookFormAdapter },
  { library: 'TanStack Form', adapter: TanstackFormAdapter },
];

/** A promise that the test settles, standing for a request that will change a field */
const holdValue = () => {
  let resolve: (value: string) => void = () => {};
  let reject: (reason: Error) => void = () => {};
  const promise = new Promise<string>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return {
    work: () => promise,
    resolve: (value: string) =>
      act(async () => {
        resolve(value);
        await Promise.resolve();
      }),
    reject: () =>
      act(async () => {
        reject(new Error('The work failed'));
        await Promise.resolve();
      }),
  };
};

type HeldFieldProps = { name: string; label: string; work: () => Promise<string> };

const HeldField = ({ name, label, work }: HeldFieldProps) => {
  const { onChange } = useField(name);
  const hold = useSubmitHold();
  const run = async () => {
    try {
      const value = await hold(work());
      onChange(value);
    } catch {
      // A real field shows its own message
    }
  };
  return (
    <button type="button" onClick={() => void run()}>
      {label}
    </button>
  );
};

const HOLD_TITLE = 'Hold Title';
const HOLD_DESCRIPTION = 'Hold Description';
const HOLD_MENU = 'Hold MenuTitle';

const heldTitleAndDescription = (
  title: ReturnType<typeof holdValue>,
  description: ReturnType<typeof holdValue>,
) => (
  <>
    <HeldField name="Title" label={HOLD_TITLE} work={title.work} />
    <HeldField name="Description" label={HOLD_DESCRIPTION} work={description.work} />
  </>
);

test.each(adapters)(
  'a submit waits for a held promise and sends the value it brings in $library',
  async ({ adapter }) => {
    const held = holdValue();
    const onSubmit = submitMock();
    renderForm({
      adapter,
      onSubmit,
      extra: <HeldField name="Title" label={HOLD_TITLE} work={held.work} />,
    });
    click(HOLD_TITLE);
    click(SUBMIT);
    await flush();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('submitting')).toBeTruthy();
    await held.resolve('Uploaded');
    expect(await submitted(onSubmit)).toEqual({
      values: { Title: 'Uploaded', Description: 'Desc', MenuTitle: 'Menu' },
      dirtyNames: ['Title'],
    });
    expect(await see('idle')).toBeTruthy();
    expect(onSubmit).toHaveBeenCalledTimes(1);
  },
);

test.each(adapters)('the hold gives back the same promise in $library', ({ adapter }) => {
  const promise = Promise.resolve('x');
  let result: Promise<string> | undefined;
  const Probe = () => {
    const hold = useSubmitHold();
    return (
      <button
        type="button"
        onClick={() => {
          result = hold(promise);
        }}
      >
        {HOLD_TITLE}
      </button>
    );
  };
  render(
    <FormStateProvider adapter={adapter} defaultValues={{ ...DEFAULTS }} onSubmit={submitMock()}>
      <Probe />
    </FormStateProvider>,
  );
  click(HOLD_TITLE);
  expect(result).toBe(promise);
});

test.each(adapters)(
  'a held promise that rejects refuses the submit, and a retry sends in $library',
  async ({ adapter }) => {
    const held = holdValue();
    const onSubmit = submitMock();
    renderForm({
      adapter,
      onSubmit,
      extra: <HeldField name="MenuTitle" label={HOLD_MENU} work={held.work} />,
    });
    change('Title', 'Typed');
    click(HOLD_MENU);
    click(SUBMIT);
    await flush();
    await held.reject();
    await see('idle');
    await flush();
    expect(onSubmit).not.toHaveBeenCalled();
    expectValue('Title', 'Typed');
    expect(screen.getByText('form dirty:Title')).toBeTruthy();
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
    click(SUBMIT);
    const sent = await submitted(onSubmit);
    expect(sent.dirtyNames).toEqual(['Title']);
    expect(sent.values.Title).toBe('Typed');
    expect(sent.values.MenuTitle).toBe('Menu');
    await see('idle');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  },
);

test.each(adapters)(
  'a promise that settled before the submit holds nothing in $library',
  async ({ adapter }) => {
    const held = holdValue();
    const onSubmit = submitMock();
    renderForm({
      adapter,
      onSubmit,
      extra: <HeldField name="MenuTitle" label={HOLD_MENU} work={held.work} />,
    });
    change('Title', 'Typed');
    click(HOLD_MENU);
    await held.reject();
    await flush();
    click(SUBMIT);
    expect((await submitted(onSubmit)).dirtyNames).toEqual(['Title']);
    await see('idle');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  },
);

test.each(
  adapters.flatMap((entry) => [
    { ...entry, end: 'both resolve', isRefused: false },
    { ...entry, end: 'the first rejects', isRefused: true },
  ]),
)('a submit waits for each of two holds when $end in $library', async ({ adapter, isRefused }) => {
  const title = holdValue();
  const description = holdValue();
  const onSubmit = submitMock();
  renderForm({ adapter, onSubmit, extra: heldTitleAndDescription(title, description) });
  click(HOLD_TITLE);
  click(HOLD_DESCRIPTION);
  click(SUBMIT);
  await flush();
  await (isRefused ? title.reject() : title.resolve('First'));
  await flush();
  expect(onSubmit).not.toHaveBeenCalled();
  expect(screen.getByText('submitting')).toBeTruthy();
  await description.resolve('Second');
  await see('idle');
  await flush();
  const sent = onSubmit.mock.calls.map(([{ values, dirtyNames }]) => ({
    Title: values.Title,
    Description: values.Description,
    dirtyNames: [...dirtyNames].sort(),
  }));
  expect(sent).toEqual(
    isRefused
      ? []
      : [{ Title: 'First', Description: 'Second', dirtyNames: ['Description', 'Title'] }],
  );
  expectValue('Description', 'Second');
});

test.each(adapters)(
  'a hold that begins while the submit waits is waited for too in $library',
  async ({ adapter }) => {
    const title = holdValue();
    const description = holdValue();
    const onSubmit = submitMock();
    renderForm({ adapter, onSubmit, extra: heldTitleAndDescription(title, description) });
    click(HOLD_TITLE);
    click(SUBMIT);
    await flush();
    click(HOLD_DESCRIPTION);
    await title.resolve('First');
    await flush();
    expect(onSubmit).not.toHaveBeenCalled();
    await description.resolve('Second');
    const { values } = await submitted(onSubmit);
    expect(values.Title).toBe('First');
    expect(values.Description).toBe('Second');
    await see('idle');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  },
);

test.each(adapters)(
  'what the user types during the wait is sent in $library',
  async ({ adapter }) => {
    const held = holdValue();
    const onSubmit = submitMock();
    renderForm({
      adapter,
      onSubmit,
      extra: <HeldField name="MenuTitle" label={HOLD_MENU} work={held.work} />,
    });
    click(HOLD_MENU);
    click(SUBMIT);
    await flush();
    change('Title', 'Typed while waiting');
    await held.resolve('New menu');
    const sent = await submitted(onSubmit);
    expect(sent.values.Title).toBe('Typed while waiting');
    expect(sent.values.MenuTitle).toBe('New menu');
    expect(sent.dirtyNames).toEqual(['MenuTitle', 'Title']);
    await see('idle');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  },
);

test.each(adapters)(
  'a field that unmounted keeps its hold until its promise settles in $library',
  async ({ adapter }) => {
    const held = holdValue();
    const onSubmit = submitMock();
    const defaultValues = { ...DEFAULTS };
    const { rerender } = renderForm({ adapter, onSubmit, defaultValues });
    rerender(defaultValues, <HeldField name="MenuTitle" label={HOLD_MENU} work={held.work} />);
    change('Title', 'Typed');
    click(HOLD_MENU);
    rerender(defaultValues);
    click(SUBMIT);
    await flush();
    expect(onSubmit).not.toHaveBeenCalled();
    await held.resolve('Held menu');
    await see('idle');
    expect((await submitted(onSubmit)).values.Title).toBe('Typed');
    click(SUBMIT);
    await submitted(onSubmit, 2);
    await see('idle');
    expect(onSubmit).toHaveBeenCalledTimes(2);
  },
);

test('useSubmitHold throws outside a form, naming itself', () => {
  expect(() => renderHook(() => useSubmitHold())).toThrow(
    new Error('useSubmitHold is used outside a form'),
  );
});
