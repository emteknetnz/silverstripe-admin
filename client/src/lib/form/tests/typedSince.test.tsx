import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { FormValues, MarkSaved, Submission, SubmitResult } from '../context';
import { FormStateProvider } from '../FormStateProvider';
import { ReactHookFormAdapter } from '../ReactHookFormAdapter';
import { TanstackFormAdapter } from '../TanstackFormAdapter';
import {
  DEFAULTS,
  Setter,
  Status,
  SUBMIT,
  TextInput,
  change,
  click,
  deferred,
  see,
  type Adapter,
  type Values,
} from './harness';

afterEach(cleanup);

const adapters = [
  { library: 'React Hook Form', adapter: ReactHookFormAdapter },
  { library: 'TanStack Form', adapter: TanstackFormAdapter },
];

type GetTypedSince = () => FormValues;

type Call = {
  submission: Submission;
  getTypedSince: GetTypedSince;
  resolve: (result: SubmitResult) => void;
};

/** An onSubmit that holds every submit until the test resolves it */
const holdSubmits = () => {
  const calls: Call[] = [];
  const onSubmit = vi.fn(
    (submission: Submission, _markSaved: MarkSaved, getTypedSince: GetTypedSince) => {
      const held = deferred();
      calls.push({ submission, getTypedSince, resolve: held.resolve });
      return held.promise;
    },
  );
  return { calls, onSubmit };
};

const renderHost = (adapter: Adapter) => {
  const { calls, onSubmit } = holdSubmits();
  render(
    <FormStateProvider adapter={adapter} defaultValues={{ ...DEFAULTS }} onSubmit={onSubmit}>
      {Object.keys(DEFAULTS).map((name) => (
        <TextInput key={name} name={name} />
      ))}
      <Status />
    </FormStateProvider>,
  );
  return calls;
};

const startSubmit = async (calls: Call[], count = 1) => {
  click(SUBMIT);
  await see('submitting');
  await vi.waitFor(() => expect(calls).toHaveLength(count));
  return calls[count - 1];
};

const readTyped = (call: Call): Values => {
  expect(call.getTypedSince).toBeInstanceOf(Function);
  return call.getTypedSince();
};

test.each(adapters)(
  'getTypedSince() is empty when nothing was typed since the submit in $library',
  async ({ adapter }) => {
    const calls = renderHost(adapter);
    change('Title', 'Sent');
    const call = await startSubmit(calls);
    expect(readTyped(call)).toStrictEqual({});
  },
);

test.each(adapters)(
  'getTypedSince() gives the same field and another one, with the value held now, in $library',
  async ({ adapter }) => {
    const calls = renderHost(adapter);
    change('Title', 'Sent');
    const call = await startSubmit(calls);
    change('Title', 'Typed since');
    expect(readTyped(call)).toStrictEqual({ Title: 'Typed since' });
    change('Description', 'Typed too');
    expect(readTyped(call)).toStrictEqual({ Title: 'Typed since', Description: 'Typed too' });
  },
);

test.each(adapters)(
  'a value put back to the sent one is not typed, one put back to the old saved one is, in $library',
  async ({ adapter }) => {
    const calls = renderHost(adapter);
    change('Title', 'Sent');
    const call = await startSubmit(calls);
    change('Title', 'Other');
    change('Title', 'Sent');
    expect(readTyped(call)).toStrictEqual({});
    change('Title', 'Old');
    expect(readTyped(call)).toStrictEqual({ Title: 'Old' });
  },
);

test.each(adapters)(
  'after a refused submit the second one measures against what it sent in $library',
  async ({ adapter }) => {
    const calls = renderHost(adapter);
    change('Title', 'A');
    const first = await startSubmit(calls);
    change('Title', 'B');
    await act(async () => {
      first.resolve({ errors: [{ id: 1, field: 'Title', value: 'Title is required' }] });
      await Promise.resolve();
    });
    await see('idle');
    const second = await startSubmit(calls, 2);
    expect(second.submission.values.Title).toBe('B');
    expect(readTyped(second)).toStrictEqual({});
    change('Title', 'C');
    expect(readTyped(second)).toStrictEqual({ Title: 'C' });
  },
);

test.each(adapters)(
  'getTypedSince() gives names as the host gave them and compares objects by content in $library',
  async ({ adapter }) => {
    const { calls, onSubmit } = holdSubmits();
    render(
      <FormStateProvider
        adapter={adapter}
        defaultValues={{ 'Item.Name': 'x', Price: { Currency: 'NZD', Amount: '1' } }}
        onSubmit={onSubmit}
      >
        <TextInput name="Item.Name" />
        <Status />
        <Setter name="Price" label="Set price" next={{ Currency: 'NZD', Amount: '20' }} />
        <Setter name="Price" label="Set price again" next={{ Currency: 'NZD', Amount: '20' }} />
      </FormStateProvider>,
    );
    click('Set price');
    const call = await startSubmit(calls);
    click('Set price again');
    expect(readTyped(call)).toStrictEqual({});
    change('Item.Name', 'y');
    expect(readTyped(call)).toStrictEqual({ 'Item.Name': 'y' });
  },
);
