import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, vi } from 'vitest';
import type { ErrorItem } from '../../../contract/types';
import type { FormAdapterComponent } from '../context';
import { FormStateProvider } from '../FormStateProvider';
import { useField, useFieldValue, useFormState, useFormValues } from '../hooks';

export type Adapter = FormAdapterComponent;
export type Values = Record<string, unknown>;
export type Submission = { values: Values; dirtyNames: string[] };
export type SubmitResult = { errors?: ErrorItem[] } | void;
export type FormState = ReturnType<typeof useFormState>;

export const DEFAULTS = { Title: 'Old', Description: 'Desc', MenuTitle: 'Menu' };
export const SUBMIT = 'Submit';

const CLEAN = 'clean';
const DIRTY = 'dirty';
const SUBMITTING = 'submitting';
const IDLE = 'idle';

export const submitMock = (...outcomes: Array<SubmitResult | Promise<SubmitResult>>) => {
  const mock = vi
    .fn<(submission: Submission) => Promise<SubmitResult>>()
    .mockResolvedValue(undefined);
  outcomes.forEach((outcome) => mock.mockImplementationOnce(() => Promise.resolve(outcome)));
  return mock;
};

export const deferred = () => {
  let resolve: (result: SubmitResult) => void = () => {};
  const promise = new Promise<SubmitResult>((done) => {
    resolve = done;
  });
  return { promise, resolve: (result: SubmitResult) => resolve(result) };
};

export const TextInput = ({ name }: { name: string }) => {
  const { value, onChange, onBlur, error, isDirty } = useField(name);
  const dirtyText = `${name} ${isDirty ? DIRTY : CLEAN}`;
  const errorText = `${name} error: ${String(error)}`;
  return (
    <>
      <input
        aria-label={name}
        value={String(value)}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
      />
      <span>{dirtyText}</span>
      {error !== null && <span>{errorText}</span>}
    </>
  );
};

export const Status = ({
  actions = {},
  onRender,
}: {
  actions?: Record<string, (state: FormState) => void>;
  onRender?: (state: FormState) => void;
}) => {
  const state = useFormState();
  onRender?.(state);
  const summary = `form ${state.isDirty ? DIRTY : CLEAN}:${[...state.dirtyNames].sort().join(',')}`;
  return (
    <>
      <p>{summary}</p>
      <p>{state.isSubmitting ? SUBMITTING : IDLE}</p>
      <ul>
        {state.errors.map((item) => (
          <li key={item.id}>{item.value}</li>
        ))}
      </ul>
      <button type="button" onClick={() => void state.submit()}>
        {SUBMIT}
      </button>
      {Object.entries(actions).map(([label, run]) => (
        <button key={label} type="button" onClick={() => run(state)}>
          {label}
        </button>
      ))}
    </>
  );
};

export const Mirror = ({ name }: { name: string }) => {
  const text = `Mirror: ${String(useFieldValue(name))}`;
  return <p>{text}</p>;
};

export const ValuesProbe = ({ onValues }: { onValues: (values: Values) => void }) => {
  onValues(useFormValues());
  return null;
};

export const Setter = ({ name, label, next }: { name: string; label: string; next: unknown }) => {
  const { onChange } = useField(name);
  return (
    <button type="button" onClick={() => onChange(next)}>
      {label}
    </button>
  );
};

type Options = {
  adapter: Adapter;
  onSubmit?: ReturnType<typeof submitMock>;
  defaultValues?: Values;
  fields?: string[];
  actions?: Record<string, (state: FormState) => void>;
  onRender?: (state: FormState) => void;
  extra?: ReactNode;
};

export const renderForm = ({
  adapter,
  onSubmit = submitMock(),
  defaultValues = { ...DEFAULTS },
  fields = ['Title', 'Description'],
  actions,
  onRender,
  extra,
}: Options) => {
  const ui = (values: Values, more: ReactNode = null) => (
    <FormStateProvider adapter={adapter} defaultValues={values} onSubmit={onSubmit}>
      {fields.map((name) => (
        <TextInput key={name} name={name} />
      ))}
      <Status actions={actions} onRender={onRender} />
      {extra}
      {more}
    </FormStateProvider>
  );
  const view = render(ui(defaultValues));
  return {
    onSubmit,
    rerender: (values: Values, more?: ReactNode) => view.rerender(ui(values, more)),
  };
};

export const change = (name: string, value: string) =>
  fireEvent.change(screen.getByRole('textbox', { name }), { target: { value } });

export const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

export const expectValue = (name: string, value: string) =>
  expect(screen.getByRole('textbox', { name })).toHaveProperty('value', value);

export const see = (text: string) => screen.findByText(text);

export const expectGone = (text: string | RegExp) =>
  waitFor(() => expect(screen.queryByText(text)).toBeNull());

export const expectValueSoon = (name: string, value: string) =>
  waitFor(() => expectValue(name, value));

export const submitted = async (onSubmit: ReturnType<typeof submitMock>, times = 1) => {
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(times));
  const call = onSubmit.mock.calls[times - 1];
  if (!call) throw new Error('onSubmit was not called');
  const [{ values, dirtyNames }] = call;
  return { values, dirtyNames: [...dirtyNames].sort() };
};
