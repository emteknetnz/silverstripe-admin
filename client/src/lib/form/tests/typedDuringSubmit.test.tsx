/* eslint-disable max-lines -- one save rule, tested on both adapters in one file */
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { MarkSaved, Submission, SubmitResult } from '../context';
import { FormStateProvider } from '../FormStateProvider';
import { ReactHookFormAdapter } from '../ReactHookFormAdapter';
import { TanstackFormAdapter } from '../TanstackFormAdapter';
import {
  DEFAULTS,
  Setter,
  Status,
  SUBMIT,
  TextInput,
  ValuesProbe,
  change,
  click,
  deferred,
  expectValue,
  see,
  type Adapter,
  type FormState,
  type Values,
} from './harness';

afterEach(cleanup);

const adapters = [
  { library: 'React Hook Form', adapter: ReactHookFormAdapter },
  { library: 'TanStack Form', adapter: TanstackFormAdapter },
];

type Call = {
  submission: Submission;
  markSaved: MarkSaved;
  resolve: (result: SubmitResult) => void;
};

/** An onSubmit that holds every submit until the test resolves it */
const holdSubmits = () => {
  const calls: Call[] = [];
  const onSubmit = vi.fn((submission: Submission, markSaved: MarkSaved) => {
    const held = deferred();
    calls.push({ submission, markSaved, resolve: held.resolve });
    return held.promise;
  });
  return { calls, onSubmit };
};

type HostProps = {
  adapter: Adapter;
  values: Values;
  onSubmit: ReturnType<typeof holdSubmits>['onSubmit'];
  actions?: Record<string, (state: FormState) => void>;
};

/** One input for each name of the default values, so the input of a name that is gone unmounts with it */
const Host = ({ adapter, values, onSubmit, actions }: HostProps) => (
  <FormStateProvider adapter={adapter} defaultValues={values} onSubmit={onSubmit}>
    {Object.keys(values).map((name) => (
      <TextInput key={name} name={name} />
    ))}
    <Status actions={actions} />
  </FormStateProvider>
);

const renderHost = (adapter: Adapter, actions?: Record<string, (state: FormState) => void>) => {
  const { calls, onSubmit } = holdSubmits();
  const ui = (values: Values) => (
    <Host adapter={adapter} values={values} onSubmit={onSubmit} actions={actions} />
  );
  const view = render(ui({ ...DEFAULTS }));
  return { calls, onSubmit, rerender: (values: Values) => view.rerender(ui(values)) };
};

const startSubmit = async (calls: Call[], count = 1) => {
  click(SUBMIT);
  await see('submitting');
  await vi.waitFor(() => expect(calls).toHaveLength(count));
  return calls[count - 1];
};

const markSaved = async (call: Call, values: Values) => {
  await act(async () => {
    call.markSaved(values);
    await Promise.resolve();
  });
};

const settle = async (call: Call, result: SubmitResult = undefined) => {
  await act(async () => {
    call.resolve(result);
    await Promise.resolve();
  });
  await see('idle');
};

const sentBy = (call: Call) => ({
  values: call.submission.values,
  dirtyNames: [...call.submission.dirtyNames].sort(),
});

test.each(adapters)(
  'text typed during a submit, in the same field, stays and is dirty in $library',
  async ({ adapter }) => {
    const { calls } = renderHost(adapter);
    change('Title', 'Sent');
    const call = await startSubmit(calls);
    change('Title', 'Typed since');
    await markSaved(call, { Title: 'Sent' });
    await settle(call);
    expectValue('Title', 'Typed since');
    await see('form dirty:Title');
    change('Title', 'Sent');
    await see('form clean:');
  },
);

test.each(adapters)(
  'an untouched field takes the saved value and the next submit sends only what is dirty in $library',
  async ({ adapter }) => {
    const { calls } = renderHost(adapter);
    change('Title', 'Sent ');
    const first = await startSubmit(calls);
    change('Description', 'Typed since');
    await markSaved(first, {
      Title: 'Sent',
      Description: 'Desc from server',
      MenuTitle: 'Menu from server',
    });
    await settle(first);
    expectValue('Title', 'Sent');
    await see('Title clean');
    expectValue('MenuTitle', 'Menu from server');
    await see('MenuTitle clean');
    expectValue('Description', 'Typed since');
    await see('form dirty:Description');
    const second = await startSubmit(calls, 2);
    expect(sentBy(second)).toEqual({
      values: { Title: 'Sent', Description: 'Typed since', MenuTitle: 'Menu from server' },
      dirtyNames: ['Description'],
    });
    await settle(second);
    change('Description', 'Desc from server');
    await see('form clean:');
  },
);

test.each(adapters)(
  'a value put back to the old saved one during the submit is a change to send in $library',
  async ({ adapter }) => {
    const { calls } = renderHost(adapter);
    change('Title', 'New');
    const first = await startSubmit(calls);
    change('Title', 'Old');
    await markSaved(first, { Title: 'New' });
    await settle(first);
    expectValue('Title', 'Old');
    await see('form dirty:Title');
    const second = await startSubmit(calls, 2);
    expect(second.submission.values.Title).toBe('Old');
    expect(sentBy(second).dirtyNames).toEqual(['Title']);
    await settle(second);
  },
);

test.each(adapters)('an object value is compared by content in $library', async ({ adapter }) => {
  const { calls, onSubmit } = holdSubmits();
  let latest: Values = {};
  render(
    <FormStateProvider
      adapter={adapter}
      defaultValues={{ Price: { Currency: 'NZD', Amount: '1' } }}
      onSubmit={onSubmit}
    >
      <Status />
      <Setter name="Price" label="Set price" next={{ Currency: 'NZD', Amount: '20' }} />
      <Setter name="Price" label="Set price again" next={{ Currency: 'NZD', Amount: '20' }} />
      <ValuesProbe
        onValues={(values) => {
          latest = values;
        }}
      />
    </FormStateProvider>,
  );
  click('Set price');
  const call = await startSubmit(calls);
  click('Set price again');
  await markSaved(call, { Price: { Currency: 'NZD', Amount: 20 } });
  await settle(call);
  expect(latest).toStrictEqual({ Price: { Currency: 'NZD', Amount: 20 } });
  await see('form clean:');
});

test.each(adapters)(
  'new defaultValues keep dirty fields and take clean, new and gone names in $library',
  async ({ adapter }) => {
    const { calls, rerender } = renderHost(adapter);
    change('Title', 'Typed');
    change('MenuTitle', 'Gone edit');
    rerender({ Title: 'Server', Description: 'New desc', Extra: 'Added' });
    await see('Extra clean');
    expectValue('Title', 'Typed');
    await see('Title dirty');
    expectValue('Description', 'New desc');
    await see('Description clean');
    expectValue('Extra', 'Added');
    expect(screen.queryByRole('textbox', { name: 'MenuTitle' })).toBeNull();
    await see('form dirty:Title');
    const call = await startSubmit(calls);
    expect(call.submission.values).toStrictEqual({
      Title: 'Typed',
      Description: 'New desc',
      Extra: 'Added',
    });
    expect(sentBy(call).dirtyNames).toEqual(['Title']);
    await settle(call);
    change('Title', 'Server');
    await see('form clean:');
  },
);

test.each(adapters)(
  'a dirty value that equals its new saved value is clean in $library',
  async ({ adapter }) => {
    const { rerender } = renderHost(adapter);
    change('Title', 'Server');
    rerender({ ...DEFAULTS, Title: 'Server' });
    expectValue('Title', 'Server');
    await see('form clean:');
    change('Title', 'Old');
    await see('form dirty:Title');
  },
);

test.each(adapters)(
  'errors stay with new defaultValues, except on a name that is gone, in $library',
  async ({ adapter }) => {
    const { rerender } = renderHost(adapter, {
      'Set errors': (state) =>
        state.setErrors([
          { id: 1, field: 'Title', value: 'Title is wrong' },
          { id: 2, field: 'MenuTitle', value: 'Menu is wrong' },
          { id: 3, value: 'Server said no' },
        ]),
    });
    change('MenuTitle', 'Gone edit');
    click('Set errors');
    await see('MenuTitle error: Menu is wrong');
    rerender({ Title: 'Old', Description: 'Desc' });
    await see('Title error: Title is wrong');
    await see('Server said no');
    rerender({ ...DEFAULTS });
    await see('MenuTitle clean');
    expectValue('MenuTitle', 'Menu');
    expect(screen.queryByText(/^MenuTitle error:/)).toBeNull();
  },
);

test.each(adapters)('a refused submit keeps everything typed in $library', async ({ adapter }) => {
  const { calls } = renderHost(adapter);
  change('Title', 'Sent');
  const first = await startSubmit(calls);
  change('Description', 'Typed since');
  await settle(first, { errors: [{ id: 1, field: 'Title', value: 'Title is required' }] });
  expectValue('Title', 'Sent');
  expectValue('Description', 'Typed since');
  await see('Title error: Title is required');
  const second = await startSubmit(calls, 2);
  expect(sentBy(second).dirtyNames).toEqual(['Description', 'Title']);
  await settle(second);
});

test.each(adapters)(
  'each submit measures against its own sent values, and reset still drops edits in $library',
  async ({ adapter }) => {
    const { calls } = renderHost(adapter, {
      Reset: (state) => state.reset({ ...DEFAULTS, Title: 'Reset' }),
    });
    change('Title', 'A');
    const first = await startSubmit(calls);
    change('Title', 'B');
    await markSaved(first, { Title: 'A' });
    await settle(first);
    const second = await startSubmit(calls, 2);
    await markSaved(second, { Title: 'B!' });
    await settle(second);
    expectValue('Title', 'B!');
    await see('form clean:');
    change('Title', 'Edit');
    change('Description', 'Edit too');
    click('Reset');
    await see('form clean:');
    expectValue('Title', 'Reset');
    expectValue('Description', 'Desc');
  },
);
