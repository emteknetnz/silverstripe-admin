import { render, screen, cleanup, fireEvent, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { ErrorItem, FormField, FormSchemaAnswer } from '../../../../contract/types';
import { readFixture } from '../../../../contract/tests/readFixture';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { FormStateProvider } from '../../../../lib/form/FormStateProvider';
import type { SubmitResult, Submission } from '../../../../lib/form/context';
import { buildDefaultValues } from '../recordValues';
import { SchemaForm } from '../SchemaForm';
import { QueryHost, Submit, fieldImporter } from './formHarness';

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

const EDIT = 'form-schema.fields-record-edit';
const RECORD = '/admin/products/products/1';
const MARKER = 'This tab has errors';

const setUrl = (url: string, state: unknown = null) => {
  window.history.replaceState(state, '', url);
};

const findById = (fields: FormField[], id: string): FormField | undefined => {
  for (const field of fields) {
    if (field.id === id) {
      return field;
    }
    const found = findById(field.children ?? [], id);
    if (found) {
      return found;
    }
  }
  return undefined;
};

const getById = (answer: FormSchemaAnswer, id: string): FormField => {
  const found = findById(answer.schema.fields, id);
  if (!found) {
    throw new Error(`The fixture has no field ${id}`);
  }
  return found;
};

/** The edit fixture with the Kinds tab holding one nested tab set of Small (Code) and Large (Supplier) */
const buildNestedAnswer = (): FormSchemaAnswer => {
  const answer = readFixture<FormSchemaAnswer>(EDIT);
  const root = getById(answer, 'Root');
  const main = getById(answer, 'Root_Main');
  const kinds = getById(answer, 'Root_Kinds');
  const nested = structuredClone(root);
  nested.id = 'Root_Kinds_Sizes';
  nested.name = 'Sizes';
  const small = structuredClone(main);
  small.id = 'Root_Kinds_Small';
  small.name = 'Small';
  small.title = 'Small';
  small.children = [getFixtureField('Code').field];
  const large = structuredClone(main);
  large.id = 'Root_Kinds_Large';
  large.name = 'Large';
  large.title = 'Large';
  large.children = [getFixtureField('Supplier').field];
  nested.children = [small, large];
  kinds.children = [nested];
  return answer;
};

const renderAnswer = (
  answer: FormSchemaAnswer,
  onSubmit: (submission: Submission) => Promise<SubmitResult> = () => Promise.resolve(undefined),
) =>
  render(
    <QueryHost>
      <FormStateProvider defaultValues={buildDefaultValues(answer)} onSubmit={onSubmit}>
        <SchemaForm schema={answer} importer={fieldImporter} />
        <Submit />
      </FormStateProvider>
    </QueryHost>,
  );

const getTab = (name: string) => screen.getByRole('tab', { name: new RegExp(`^${name}`) });

const isSelected = (name: string) => getTab(name).getAttribute('aria-selected');

const buildError = (field: string, id: number): ErrorItem => ({
  type: 'error',
  code: 'validation_failed',
  value: `${field} is wrong`,
  field,
  id,
});

test('on load the tab set opens the tab that the tab parameter names', async () => {
  setUrl(`${RECORD}?tab=Root_Kinds`);
  renderAnswer(readFixture<FormSchemaAnswer>(EDIT));
  await screen.findByRole('tab', { name: /^Kinds/ });
  expect(isSelected('Kinds')).toBe('true');
  expect(isSelected('Main')).toBe('false');
  expect(await screen.findByRole('textbox', { name: 'Code' })).toBeTruthy();
  expect(screen.queryByRole('textbox', { name: 'Title' })).toBeNull();
});

test.each([
  { name: 'no tab parameter', url: RECORD },
  { name: 'a tab parameter that names no tab of the form', url: `${RECORD}?tab=Root_Nope` },
])('with $name the first tab opens', async ({ url }) => {
  setUrl(url);
  renderAnswer(readFixture<FormSchemaAnswer>(EDIT));
  await screen.findByRole('tab', { name: /^Main/ });
  expect(isSelected('Main')).toBe('true');
  expect(isSelected('Kinds')).toBe('false');
  expect(await screen.findByRole('textbox', { name: 'Title' })).toBeTruthy();
  expect(screen.queryByRole('textbox', { name: 'Code' })).toBeNull();
});

test('a click on a tab writes tab with replaceState and keeps the other query keys and the history state', async () => {
  setUrl(`${RECORD}?view=grid`, { idx: 4, key: 'k' });
  const lengthBefore = window.history.length;
  const pushState = vi.spyOn(window.history, 'pushState');
  try {
    renderAnswer(readFixture<FormSchemaAnswer>(EDIT));
    fireEvent.click(await screen.findByRole('tab', { name: /^Kinds/ }));
    expect(window.location.pathname).toBe(RECORD);
    const query = new URLSearchParams(window.location.search);
    expect(query.get('view')).toBe('grid');
    expect(query.getAll('tab')).toEqual(['Root_Kinds']);
    expect(window.history.state).toEqual({ idx: 4, key: 'k' });
    expect(window.history.length).toBe(lengthBefore);
    expect(pushState).not.toHaveBeenCalled();
    expect(isSelected('Kinds')).toBe('true');
    expect(await screen.findByRole('textbox', { name: 'Code' })).toBeTruthy();
  } finally {
    pushState.mockRestore();
  }
});

test('a click replaces an existing tab value and does not add a second one', async () => {
  setUrl(`${RECORD}?tab=Root_Kinds&view=grid`);
  renderAnswer(readFixture<FormSchemaAnswer>(EDIT));
  fireEvent.click(await screen.findByRole('tab', { name: /^Main/ }));
  const query = new URLSearchParams(window.location.search);
  expect(query.getAll('tab')).toEqual(['Root_Main']);
  expect(query.get('view')).toBe('grid');
  expect(isSelected('Main')).toBe('true');
  expect(await screen.findByRole('textbox', { name: 'Title' })).toBeTruthy();
});

test('a nested tab set renders its own tab list, and a nested tab ID opens both tab sets', async () => {
  setUrl(`${RECORD}?tab=Root_Kinds_Large`);
  renderAnswer(buildNestedAnswer());
  await screen.findByRole('tab', { name: /^Large/ });
  expect(screen.getAllByRole('tablist')).toHaveLength(2);
  expect(isSelected('Kinds')).toBe('true');
  expect(isSelected('Large')).toBe('true');
  expect(isSelected('Main')).toBe('false');
  expect(isSelected('Small')).toBe('false');
  expect(await screen.findByRole('textbox', { name: 'Supplier' })).toBeTruthy();
  expect(screen.queryByRole('textbox', { name: 'Code' })).toBeNull();
  expect(screen.queryByRole('textbox', { name: 'Title' })).toBeNull();
  const large = getTab('Large');
  expect(large.id).toBe('Form_ApiForm_fields-records_1_Root_Kinds_Large-tab');
  expect(large.getAttribute('aria-controls')).toBe(
    'Form_ApiForm_fields-records_1_Root_Kinds_Large-panel',
  );
  fireEvent.click(getTab('Small'));
  expect(new URLSearchParams(window.location.search).getAll('tab')).toEqual(['Root_Kinds_Small']);
  expect(await screen.findByRole('textbox', { name: 'Code' })).toBeTruthy();
});

test('a tab set with hideNav renders its panels with no tab list', async () => {
  setUrl(RECORD);
  const answer = readFixture<FormSchemaAnswer>(EDIT);
  const entry = answer.state.fields.find((state) => state.id === 'Root');
  if (!entry) {
    throw new Error('The fixture has no state entry for Root');
  }
  entry.hideNav = true;
  renderAnswer(answer);
  expect(await screen.findByRole('textbox', { name: 'Title' })).toBeTruthy();
  expect(screen.queryByRole('tablist')).toBeNull();
  expect(screen.queryAllByRole('tab')).toHaveLength(0);
});

test('after a failed save, the tab that holds the invalid field shows the marker and opens', async () => {
  setUrl(RECORD);
  renderAnswer(readFixture<FormSchemaAnswer>(EDIT), () =>
    Promise.resolve({ errors: [buildError('Code', 0)] }),
  );
  await screen.findByRole('tab', { name: /^Main/ });
  expect(screen.queryByText(MARKER)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(isSelected('Kinds')).toBe('true'));
  expect(within(getTab('Kinds')).getByText(MARKER)).toBeTruthy();
  expect(within(getTab('Main')).queryByText(MARKER)).toBeNull();
  expect(screen.getAllByText(MARKER)).toHaveLength(1);
  expect(screen.getByRole('textbox', { name: 'Code' })).toBeTruthy();
  expect(screen.getByText('Code is wrong')).toBeTruthy();
});

test('after a failed save, the first tab in order that holds an error opens, even when a later one is open', async () => {
  setUrl(RECORD);
  renderAnswer(readFixture<FormSchemaAnswer>(EDIT), () =>
    Promise.resolve({ errors: [buildError('Code', 0), buildError('Title', 1)] }),
  );
  fireEvent.click(await screen.findByRole('tab', { name: /^Kinds/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(isSelected('Main')).toBe('true'));
  expect(isSelected('Kinds')).toBe('false');
  expect(within(getTab('Main')).getByText(MARKER)).toBeTruthy();
  expect(within(getTab('Kinds')).getByText(MARKER)).toBeTruthy();
  expect(screen.getByRole('textbox', { name: 'Title' })).toBeTruthy();
});

test('an error in a nested tab marks and opens both the nested tab and the tab that holds it', async () => {
  setUrl(RECORD);
  renderAnswer(buildNestedAnswer(), () => Promise.resolve({ errors: [buildError('Supplier', 0)] }));
  await screen.findByRole('tab', { name: /^Main/ });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await waitFor(() => {
    expect(isSelected('Kinds')).toBe('true');
    expect(isSelected('Large')).toBe('true');
  });
  expect(within(getTab('Kinds')).getByText(MARKER)).toBeTruthy();
  expect(within(getTab('Large')).getByText(MARKER)).toBeTruthy();
  expect(within(getTab('Main')).queryByText(MARKER)).toBeNull();
  expect(within(getTab('Small')).queryByText(MARKER)).toBeNull();
  expect(await screen.findByRole('textbox', { name: 'Supplier' })).toBeTruthy();
  expect(screen.getByText('Supplier is wrong')).toBeTruthy();
});
