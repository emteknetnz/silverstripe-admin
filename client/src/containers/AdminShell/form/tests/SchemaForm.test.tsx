/* eslint-disable @typescript-eslint/no-unsafe-type-assertion -- tests build a CastHtml value from a literal */
import type { ComponentType } from 'react';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { CastHtml } from '../../../../contract/CastHtml';
import type { FormField, FormSchemaAnswer } from '../../../../contract/types';
import { readFixture } from '../../../../contract/tests/readFixture';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { FormStateProvider } from '../../../../lib/form/FormStateProvider';
import { useFormValues } from '../../../../lib/form/hooks';
import type { Importer } from '../../../../lib/modules/moduleLoader';
import type { FormValues } from '../../../../lib/form/context';
import { buildDefaultValues, collectLeaves } from '../recordValues';
import { SchemaForm } from '../SchemaForm';
import { FormHost, fieldImporter } from './formHarness';

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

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
  // The other tab holds more text fields, which would ask the importer for TextField too
  const root = findInTree(answer.schema.fields, 'Root');
  if (!root?.children) {
    throw new Error('The fixture has no Root tab set with children');
  }
  root.children = root.children.filter((tab) => tab.name === 'Main');
  const importer = vi.fn(fieldImporter);
  renderForm(answer, importer);
  expect(await screen.findByText(/The component here \(.*\) failed to load/)).toBeTruthy();
  expect(screen.queryByRole('textbox', { name: getFixtureField('Title').title })).toBeNull();
  expect(
    await screen.findByRole('textbox', { name: getFixtureField('Description').title }),
  ).toBeTruthy();
  expect(
    await screen.findByRole('checkbox', { name: getFixtureField('IsAvailable').title }),
  ).toBeTruthy();
  expect(
    await screen.findByRole('combobox', { name: getFixtureField('Category').title }),
  ).toBeTruthy();
  expect(
    await screen.findByRole('spinbutton', { name: getFixtureField('Stock').title }),
  ).toBeTruthy();
  expect(importer.mock.calls.some(([url]) => url.includes('TextField.js'))).toBe(false);
});

test('SchemaForm renders the children of Tabs and TabItem, not a field for each', async () => {
  renderForm(readFixture<FormSchemaAnswer>(EDIT));
  // Each field component loads on its own, so the counts are complete only once the last one has loaded
  await waitFor(() => {
    expect(screen.getAllByRole('textbox')).toHaveLength(2);
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    expect(screen.getAllByRole('combobox')).toHaveLength(1);
    expect(screen.getAllByRole('spinbutton')).toHaveLength(1);
  });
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

const findTitleField = (answer: FormSchemaAnswer): FormField => {
  const field = findInTree(answer.schema.fields, 'Title');
  if (!field) {
    throw new Error('The fixture has no Title field');
  }
  return field;
};

test('SchemaForm passes an HTML description from the schema to the holder', async () => {
  const answer = structuredClone(readFixture<FormSchemaAnswer>(EDIT));
  findTitleField(answer).description = {
    html: '<strong>Shown</strong> in the list' as CastHtml,
  };
  renderForm(answer);
  await screen.findByRole('textbox', { name: getFixtureField('Title').title });
  expect(screen.getByText('Shown').tagName).toBe('STRONG');
});

test('SchemaForm shows a form message above the fields', async () => {
  const answer = structuredClone(readFixture<FormSchemaAnswer>(EDIT));
  answer.state.messages = [{ value: 'Saved with warnings', type: 'warning' }];
  renderForm(answer);
  const titleBox = await screen.findByRole('textbox', { name: getFixtureField('Title').title });
  const alert = screen.getByRole('alert');
  expect(alert.textContent).toContain('Saved with warnings');
  expect(alert.classList.contains('alert-warning')).toBe(true);
  expect(alert.compareDocumentPosition(titleBox) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
});

test('SchemaForm renders an HTML form message as markup', async () => {
  const answer = structuredClone(readFixture<FormSchemaAnswer>(EDIT));
  answer.state.messages = [
    { value: { html: '<strong>Saved</strong> with notes' as CastHtml }, type: 'good' },
  ];
  renderForm(answer);
  await screen.findByRole('textbox', { name: getFixtureField('Title').title });
  const strong = screen.getByText('Saved');
  expect(strong.tagName).toBe('STRONG');
  expect(screen.getByRole('alert').contains(strong)).toBe(true);
});

test("SchemaForm shows a field state's message with its field", async () => {
  const answer = structuredClone(readFixture<FormSchemaAnswer>(EDIT));
  const title = getFixtureField('Title');
  const fieldState = answer.state.fields.find((state) => state.id === title.field.id);
  if (!fieldState) {
    throw new Error('The fixture has no state for the Title field');
  }
  fieldState.message = { value: 'Title is taken', type: 'error' };
  renderForm(answer);
  await screen.findByRole('textbox', { name: title.title });
  const descriptionBox = screen.getByRole('textbox', {
    name: getFixtureField('Description').title,
  });
  const label = screen.getByText(title.title, { selector: 'label' });
  const alerts = screen.getAllByRole('alert');
  expect(alerts).toHaveLength(1);
  const [alert] = alerts;
  expect(alert.textContent).toContain('Title is taken');
  expect(alert.classList.contains('alert-danger')).toBe(true);
  expect(label.compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
  expect(alert.compareDocumentPosition(descriptionBox) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(
    0,
  );
});

test('SchemaForm with no messages shows no alert', async () => {
  renderForm(readFixture<FormSchemaAnswer>(EDIT));
  await screen.findByRole('textbox', { name: getFixtureField('Title').title });
  expect(screen.queryByRole('alert')).toBeNull();
});

test("SchemaForm wires the holder's description ID to the loaded field component", async () => {
  const answer = structuredClone(readFixture<FormSchemaAnswer>(EDIT));
  findTitleField(answer).description = 'Shown in the list';
  renderForm(answer);
  const titleBox = await screen.findByRole('textbox', { name: getFixtureField('Title').title });
  const descriptionEl = screen.getByText('Shown in the list');
  expect(descriptionEl.id).not.toBe('');
  expect(titleBox.getAttribute('aria-describedby')).toBe(descriptionEl.id);
  expect(screen.queryByRole('group')).toBeNull();
});

const GROUP = 'form-schema.security-group';

const renderGroupForm = (importer: Importer, Probe?: ComponentType, literalFile?: string) => {
  const answer = readFixture<FormSchemaAnswer>(GROUP);
  const literal = collectLeaves(answer.schema.fields).find((field) => field.name === '');
  if (literal && literalFile) {
    literal.componentFile = literalFile;
  }
  return render(
    <FormStateProvider
      defaultValues={buildDefaultValues(answer)}
      onSubmit={() => Promise.resolve(undefined)}
    >
      <SchemaForm schema={answer} importer={importer} />
      {Probe ? <Probe /> : null}
    </FormStateProvider>,
  );
};

test('SchemaForm gives a structural leaf its state value, not a form value', async () => {
  renderGroupForm(fieldImporter);
  fireEvent.click(screen.getByRole('tab', { name: 'Roles' }));
  expect(await screen.findByRole('link', { name: 'Manage roles', hidden: true })).toBeTruthy();
  expect(screen.getByText(/Roles are predefined sets of permissions/)).toBeTruthy();
});

test("a structural leaf's onChange changes no form value", async () => {
  const Poke = ({ onChange }: { onChange: (value: unknown) => void }) => (
    <button type="button" onClick={() => onChange('changed')}>
      {/* eslint-disable-next-line react/jsx-no-literals -- test text */}
      {'Poke'}
    </button>
  );
  // The module loader caches a file by URL, so the literal gets a URL no other test loads
  const pokeFile = '/_resources/test/PokeLiteral.js';
  const importer: Importer = (url) =>
    url === pokeFile ? Promise.resolve({ default: Poke }) : fieldImporter(url);
  let latest: FormValues = {};
  const Probe = () => {
    latest = useFormValues();
    return null;
  };
  renderGroupForm(importer, Probe, pokeFile);
  const poke = await screen.findByRole('button', { name: 'Poke', hidden: true });
  const before = structuredClone(latest);
  fireEvent.click(poke);
  expect(latest).toEqual(before);
  expect(Object.keys(latest)).not.toContain('');
});

test('SchemaForm renders a hidden field as nothing, not as a failed component', async () => {
  renderGroupForm(fieldImporter);
  await screen.findByRole('textbox', { name: 'Group name' });
  expect(screen.queryByText(PLACEHOLDER)).toBeNull();
  expect(screen.queryByText('ID')).toBeNull();
});

test('SchemaForm gives two forms on one page no shared tab or panel ID', async () => {
  const records = readFixture<FormSchemaAnswer>(EDIT);
  const rows = readFixture<FormSchemaAnswer>('form-schema.fields-row-edit');
  render(
    <>
      <FormHost answer={records}>
        <SchemaForm schema={records} importer={fieldImporter} />
      </FormHost>
      <FormHost answer={rows}>
        <SchemaForm schema={rows} importer={fieldImporter} />
      </FormHost>
    </>,
  );
  await screen.findAllByRole('tab');
  const tabs = screen.getAllByRole('tab');
  const panels = screen.getAllByRole('tabpanel', { hidden: true });
  expect(tabs).toHaveLength(3);
  expect(panels).toHaveLength(3);
  const tabIds = tabs.map((tab) => tab.id);
  const panelIds = panels.map((panel) => panel.id);
  expect(new Set([...tabIds, ...panelIds]).size).toBe(tabs.length + panels.length);
  expect(tabIds[0]).toBe(`${records.schema.id}_Root_Main-tab`);
  expect(tabIds).toContain(`${rows.schema.id}_Root_Main-tab`);
});

test('SchemaForm names a tab and its panel by the form-prefixed IDs', async () => {
  renderGroupForm(fieldImporter);
  const answer = readFixture<FormSchemaAnswer>(GROUP);
  const tabs = await screen.findAllByRole('tab');
  const tabFields = findInTree(answer.schema.fields, 'Root')?.children ?? [];
  expect(tabs).toHaveLength(3);
  expect(tabFields).toHaveLength(3);
  tabFields.forEach((tabField, index) => {
    const tabId = `${answer.schema.id}_${tabField.id}-tab`;
    const panelId = `${answer.schema.id}_${tabField.id}-panel`;
    expect(tabs[index]?.id).toBe(tabId);
    expect(tabs[index]?.getAttribute('aria-controls')).toBe(panelId);
    const panel = document.getElementById(panelId);
    expect(panel?.getAttribute('role')).toBe('tabpanel');
    expect(panel?.getAttribute('aria-labelledby')).toBe(tabId);
  });
});

test('SchemaForm renders a disabled field disabled, with its value', async () => {
  const answer = structuredClone(readFixture<FormSchemaAnswer>(EDIT));
  const email = findInTree(answer.schema.fields, 'Email');
  if (!email) {
    throw new Error('The fixture has no Email field');
  }
  email.disabled = true;
  email.readOnly = false;
  const { title, state } = getFixtureField('Email');
  renderForm(answer);
  fireEvent.click(await screen.findByRole('tab', { name: 'Kinds' }));
  const input = await screen.findByRole<HTMLInputElement>('textbox', { name: title });
  expect(input.disabled).toBe(true);
  expect(input.readOnly).toBe(false);
  expect(input.value).toBe(state.value || '');
  expect(screen.queryByText(PLACEHOLDER)).toBeNull();
});
