import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { FormField, FormSchemaAnswer } from '../../../../contract/types';
import { readFixture } from '../../../../contract/tests/readFixture';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { useFormValues } from '../../../../lib/form/hooks';
import type { FormValues } from '../../../../lib/form/context';
import { SchemaForm } from '../SchemaForm';
import { FormHost, fieldImporter } from './formHarness';

afterEach(cleanup);

const EDIT = 'form-schema.fields-record-edit';
const READONLY = 'form-schema.fields-record-readonly';
const LAYOUT = 'form-schema.fields-record-layout';
const PLACEHOLDER = /The component here/;

const renderForm = (answer: FormSchemaAnswer, importer = fieldImporter) =>
  render(
    <FormHost answer={answer}>
      <SchemaForm schema={answer} importer={importer} />
    </FormHost>,
  );

const findInTree = (fields: FormField[], name: string): FormField | undefined => {
  for (const field of fields) {
    if (field.name === name) {
      return field;
    }
    const found = findInTree(field.children ?? [], name);
    if (found) {
      return found;
    }
  }
  return undefined;
};

const mainOf = (answer: FormSchemaAnswer): FormField[] => {
  const main = findInTree(answer.schema.fields, 'Main');
  if (!main?.children) {
    throw new Error('The fixture has no Main tab with children');
  }
  return main.children;
};

test('SchemaForm renders the five fields of the recorded schema with their state values', async () => {
  const answer = readFixture<FormSchemaAnswer>(EDIT);
  const title = getFixtureField('Title');
  const description = getFixtureField('Description');
  const available = getFixtureField('IsAvailable');
  const category = getFixtureField('Category');
  const stock = getFixtureField('Stock');
  renderForm(answer);
  const titleBox = await screen.findByRole<HTMLInputElement>('textbox', { name: title.title });
  expect(titleBox.value).toBe(title.state.value);
  expect(titleBox.id).toBe(title.field.id);
  const descriptionBox = screen.getByRole<HTMLTextAreaElement>('textbox', {
    name: description.title,
  });
  expect(descriptionBox.tagName).toBe('TEXTAREA');
  expect(descriptionBox.value).toBe(description.state.value);
  const checkbox = screen.getByRole<HTMLInputElement>('checkbox', { name: available.title });
  expect(checkbox.checked).toBe(available.state.value === true);
  const select = screen.getByRole<HTMLSelectElement>('combobox', { name: category.title });
  expect(select.value).toBe(category.state.value);
  expect(Array.from(select.options).map((option) => option.text)).toEqual(
    (category.state.source ?? []).map((option) => option.title),
  );
  const spin = screen.getByRole<HTMLInputElement>('spinbutton', { name: stock.title });
  expect(spin.value).toBe(String(stock.state.value));
  expect(screen.queryByText(PLACEHOLDER)).toBeNull();
});

test('SchemaForm passes a change in a rendered field to useFormValues()', async () => {
  const answer = readFixture<FormSchemaAnswer>(EDIT);
  const title = getFixtureField('Title');
  const description = getFixtureField('Description');
  const available = getFixtureField('IsAvailable');
  const category = getFixtureField('Category');
  const stock = getFixtureField('Stock');
  let latest: FormValues = {};
  const Probe = () => {
    latest = useFormValues();
    return null;
  };
  render(
    <FormHost answer={answer}>
      <SchemaForm schema={answer} importer={fieldImporter} />
      <Probe />
    </FormHost>,
  );
  fireEvent.change(await screen.findByRole('textbox', { name: title.title }), {
    target: { value: 'Changed title' },
  });
  fireEvent.click(screen.getByRole('checkbox', { name: available.title }));
  fireEvent.change(screen.getByRole('spinbutton', { name: stock.title }), {
    target: { value: '7' },
  });
  await waitFor(() =>
    expect(latest).toMatchObject({ Title: 'Changed title', IsAvailable: false, Stock: 7 }),
  );
  expect(latest.Description).toBe(description.state.value);
  expect(latest.Category).toBe(category.state.value);
});

test('SchemaForm shows the unsupported placeholder for a field with no componentFile and renders the rest', async () => {
  const answer = structuredClone(readFixture<FormSchemaAnswer>(EDIT));
  const titleField = findInTree(answer.schema.fields, 'Title');
  if (!titleField) {
    throw new Error('The fixture has no Title field');
  }
  delete titleField.componentFile;
  const importer = vi.fn(fieldImporter);
  renderForm(answer, importer);
  expect(await screen.findByText(/The component here \(.*\) failed to load/)).toBeTruthy();
  expect(screen.queryByRole('textbox', { name: getFixtureField('Title').title })).toBeNull();
  expect(
    await screen.findByRole('textbox', { name: getFixtureField('Description').title }),
  ).toBeTruthy();
  expect(screen.getByRole('checkbox', { name: getFixtureField('IsAvailable').title })).toBeTruthy();
  expect(screen.getByRole('combobox', { name: getFixtureField('Category').title })).toBeTruthy();
  expect(screen.getByRole('spinbutton', { name: getFixtureField('Stock').title })).toBeTruthy();
  expect(importer.mock.calls.some(([url]) => url.includes('TextField.js'))).toBe(false);
});

test('SchemaForm renders the children of Tabs and TabItem, not a field for each', async () => {
  renderForm(readFixture<FormSchemaAnswer>(EDIT));
  await screen.findByRole('textbox', { name: getFixtureField('Title').title });
  expect(screen.getAllByRole('textbox')).toHaveLength(2);
  expect(screen.getAllByRole('checkbox')).toHaveLength(1);
  expect(screen.getAllByRole('combobox')).toHaveLength(1);
  expect(screen.getAllByRole('spinbutton')).toHaveLength(1);
  expect(screen.queryByText(PLACEHOLDER)).toBeNull();
  expect(screen.queryByLabelText('Root')).toBeNull();
});

test('SchemaForm renders nothing in the form for a layout entry', async () => {
  const answer = readFixture<FormSchemaAnswer>(LAYOUT);
  const title = getFixtureField('Title', LAYOUT);
  renderForm(answer);
  expect(await screen.findByRole('textbox', { name: title.title })).toBeTruthy();
  const area = findInTree(answer.schema.fields, 'Area');
  expect(area?.title).toBe('Area');
  expect(screen.queryByText('Area')).toBeNull();
  expect(screen.queryByText(PLACEHOLDER)).toBeNull();
});

test('SchemaForm renders the actions of the schema as buttons, and none for an empty list', async () => {
  const answer = readFixture<FormSchemaAnswer>(EDIT);
  const titleName = getFixtureField('Title').title;
  expect(answer.schema.actions).toEqual([]);
  renderForm(answer);
  await screen.findByRole('textbox', { name: titleName });
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  cleanup();
  const withAction = structuredClone(answer);
  const action: FormField = {
    ...structuredClone(mainOf(withAction)[0]),
    name: 'action_doSave',
    title: 'Save',
    component: 'FormAction',
  };
  delete action.componentFile;
  withAction.schema.actions = [action];
  renderForm(withAction);
  await screen.findByRole('textbox', { name: titleName });
  expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
});

test('SchemaForm renders the read-only schema of a viewer with each value and no placeholder', async () => {
  const answer = readFixture<FormSchemaAnswer>(READONLY);
  const title = getFixtureField('Title', READONLY);
  const description = getFixtureField('Description', READONLY);
  const available = getFixtureField('IsAvailable', READONLY);
  const category = getFixtureField('Category', READONLY);
  const stock = getFixtureField('Stock', READONLY);
  renderForm(answer);
  const titleBox = await screen.findByRole<HTMLInputElement>('textbox', { name: title.title });
  expect(titleBox.value).toBe(title.state.value);
  expect(titleBox.readOnly).toBe(true);
  const descriptionBox = screen.getByRole<HTMLInputElement>('textbox', {
    name: description.title,
  });
  expect(descriptionBox.value).toBe(description.state.value);
  expect(descriptionBox.readOnly).toBe(true);
  const checkbox = screen.getByRole<HTMLInputElement>('checkbox', { name: available.title });
  expect(checkbox.checked).toBe(available.state.value === true);
  expect(checkbox.disabled).toBe(true);
  const categoryBox = screen.getByRole<HTMLInputElement>('textbox', { name: category.title });
  expect(categoryBox.value).toBe(category.state.value);
  expect(categoryBox.readOnly).toBe(true);
  const spin = screen.getByRole<HTMLInputElement>('spinbutton', { name: stock.title });
  expect(spin.value).toBe(String(stock.state.value));
  expect(screen.queryByText(PLACEHOLDER)).toBeNull();
});
