import { render, screen, cleanup, fireEvent, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { ErrorItem, FormField, FormSchemaAnswer } from '../../../../contract/types';
import { readFixture } from '../../../../contract/tests/readFixture';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { FormStateProvider } from '../../../../lib/form/FormStateProvider';
import type { SubmitResult, Submission } from '../../../../lib/form/context';
import { buildDefaultValues, collectLeaves, isSendable } from '../recordValues';
import { SchemaForm } from '../SchemaForm';
import { QueryHost, Submit, fieldImporter } from './formHarness';

afterEach(cleanup);

const KINDS_FIXTURE = 'form-schema.fields-record-edit';

const findByComponent = (fields: FormField[], component: string): FormField | undefined => {
  for (const field of fields) {
    if (field.component === component) {
      return field;
    }
    const found = findByComponent(field.children ?? [], component);
    if (found) {
      return found;
    }
  }
  return undefined;
};

const getContainer = (answer: FormSchemaAnswer, component: string): FormField => {
  const found = findByComponent(answer.schema.fields, component);
  if (!found) {
    throw new Error(`The fixture has no ${component}`);
  }
  return found;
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

const findByName = (fields: FormField[], name: string): FormField | undefined => {
  for (const field of fields) {
    if (field.name === name) {
      return field;
    }
    const found = findByName(field.children ?? [], name);
    if (found) {
      return found;
    }
  }
  return undefined;
};

const getNamedField = (answer: FormSchemaAnswer, name: string): FormField => {
  const found = findByName(answer.schema.fields, name);
  if (!found) {
    throw new Error(`The fixture has no field named ${name}`);
  }
  return found;
};

const collectContainers = (fields: FormField[]): FormField[] =>
  fields.flatMap((field) => (field.children ? [field, ...collectContainers(field.children)] : []));

/** The recorded answer with the fields replaced by one recorded composite around the Code and Supplier leaves */
const buildCompositeAnswer = (overrides: {
  title: string | null;
  legend: string | null;
}): FormSchemaAnswer => {
  const answer = readFixture<FormSchemaAnswer>(KINDS_FIXTURE);
  const composite = structuredClone(getContainer(answer, 'CompositeField'));
  composite.title = overrides.title;
  composite.data = { ...composite.data, legend: overrides.legend };
  composite.children = [getFixtureField('Code').field, getFixtureField('Supplier').field];
  answer.schema.fields = [composite];
  return answer;
};

const renderAnswer = (
  answer: FormSchemaAnswer,
  onSubmit?: (s: Submission) => Promise<SubmitResult>,
) =>
  render(
    <QueryHost>
      <FormStateProvider
        defaultValues={buildDefaultValues(answer)}
        onSubmit={onSubmit ?? (() => Promise.resolve(undefined))}
      >
        <SchemaForm schema={answer} importer={fieldImporter} />
        <Submit />
      </FormStateProvider>
    </QueryHost>,
  );

const getKindsTabName = (answer: FormSchemaAnswer): string => {
  const tab = findById(answer.schema.fields, 'Root_Kinds');
  if (typeof tab?.title !== 'string') {
    throw new Error('The fixture has no Root_Kinds tab with a text title');
  }
  return tab.title;
};

test('a CompositeField with a legend is a group named by the legend, holding its children in order', async () => {
  const code = getFixtureField('Code');
  const supplier = getFixtureField('Supplier');
  renderAnswer(buildCompositeAnswer({ title: null, legend: 'Product codes' }));
  const group = await screen.findByRole('group', { name: 'Product codes' });
  expect(group.tagName).toBe('FIELDSET');
  await within(group).findByRole('textbox', { name: supplier.title });
  const boxes = within(group).getAllByRole('textbox');
  expect(boxes).toHaveLength(2);
  expect(boxes.map((box) => box.getAttribute('id'))).toEqual([code.field.id, supplier.field.id]);
  const codeBox = within(group).getByRole<HTMLInputElement>('textbox', { name: code.title });
  expect(codeBox.value).toBe(code.state.value ?? '');
  expect(within(group).getByRole('textbox', { name: supplier.title })).toBe(boxes[1]);
});

test('a CompositeField with no legend takes its title as the legend', async () => {
  const code = getFixtureField('Code');
  const supplier = getFixtureField('Supplier');
  renderAnswer(buildCompositeAnswer({ title: 'Supplier details', legend: null }));
  const group = await screen.findByRole('group', { name: 'Supplier details' });
  expect(group.tagName).toBe('FIELDSET');
  expect(await within(group).findByRole('textbox', { name: code.title })).toBeTruthy();
  expect(await within(group).findByRole('textbox', { name: supplier.title })).toBeTruthy();
});

test('a CompositeField with neither a legend nor a title renders a plain group with no fieldset', async () => {
  const code = getFixtureField('Code');
  const supplier = getFixtureField('Supplier');
  const { container } = renderAnswer(buildCompositeAnswer({ title: null, legend: null }));
  const codeBox = await screen.findByRole('textbox', { name: code.title });
  const supplierBox = screen.getByRole('textbox', { name: supplier.title });
  expect(screen.queryByRole('group')).toBeNull();
  expect(container.querySelector('fieldset')).toBeNull();
  expect(
    Array.from(container.querySelectorAll('div')).some(
      (element) => element.contains(codeBox) && element.contains(supplierBox),
    ),
  ).toBe(true);
});

test("a FieldGroup's children share one group labelled by the field group's title", async () => {
  const answer = readFixture<FormSchemaAnswer>(KINDS_FIXTURE);
  const fieldGroup = getContainer(answer, 'FieldGroup');
  expect(typeof fieldGroup.title).toBe('string');
  expect(fieldGroup.title).not.toBe('');
  const groupTitle = typeof fieldGroup.title === 'string' ? fieldGroup.title : '';
  const leaves = collectLeaves(fieldGroup.children ?? []);
  expect(leaves.length).toBeGreaterThan(0);
  renderAnswer(answer);
  fireEvent.click(await screen.findByRole('tab', { name: getKindsTabName(answer) }));
  const group = await screen.findByRole('group', { name: groupTitle });
  expect(group.tagName).toBe('FIELDSET');
  leaves.forEach((leaf) => {
    const box = within(group).getByRole('textbox', {
      name: typeof leaf.title === 'string' ? leaf.title : '',
    });
    expect(box).toBeTruthy();
  });
  const textLeaves = leaves.filter((leaf) => leaf.componentFile?.includes('/fields/TextField.js'));
  expect(within(group).getAllByRole('textbox')).toHaveLength(textLeaves.length);
});

test('values typed into fields inside the composites save through the form, with no container key', async () => {
  const answer = readFixture<FormSchemaAnswer>(KINDS_FIXTURE);
  const code = getFixtureField('Code');
  const supplier = getFixtureField('Supplier');
  const title = getFixtureField('Title');
  const onSubmit = vi.fn((submission: Submission) => {
    void submission;
    return Promise.resolve(undefined);
  });
  renderAnswer(answer, onSubmit);
  fireEvent.click(await screen.findByRole('tab', { name: getKindsTabName(answer) }));
  fireEvent.change(await screen.findByRole('textbox', { name: code.title }), {
    target: { value: 'JW-100' },
  });
  fireEvent.change(screen.getByRole('textbox', { name: supplier.title }), {
    target: { value: 'Acme Supplies' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  const submission = onSubmit.mock.calls[0]?.[0];
  expect(submission?.values.Code).toBe('JW-100');
  expect(submission?.values.Supplier).toBe('Acme Supplies');
  expect(submission?.dirtyNames).toContain('Code');
  expect(submission?.dirtyNames).toContain('Supplier');
  expect(submission?.values.Title).toBe(title.state.value ?? '');
  expect(submission?.values.Delivery).toBe('pickup');
  collectContainers(answer.schema.fields)
    .filter((container) => container.name !== 'Delivery')
    .forEach((container) => {
      expect(Object.keys(submission?.values ?? {})).not.toContain(container.name);
    });
  ['MoreDetails', 'PostCodeGroup', 'PickupStoreGroup'].forEach((name) => {
    expect(Object.keys(submission?.values ?? {})).not.toContain(name);
  });
});

const openKindsTab = async (answer: FormSchemaAnswer) => {
  fireEvent.click(await screen.findByRole('tab', { name: getKindsTabName(answer) }));
};

const getToggleButton = () => screen.getByRole('button', { name: 'More details' });

const captureSubmit = () =>
  vi.fn((submission: Submission) => {
    void submission;
    return Promise.resolve(undefined);
  });

test('the toggle is a closed disclosure on load when startClosed is true', async () => {
  const answer = readFixture<FormSchemaAnswer>(KINDS_FIXTURE);
  expect(getNamedField(answer, 'MoreDetails').data.startClosed).toBe(true);
  renderAnswer(answer);
  await openKindsTab(answer);
  const button = await screen.findByRole('button', { name: 'More details' });
  expect(button.getAttribute('aria-expanded')).toBe('false');
  const panelId = button.getAttribute('aria-controls');
  expect(panelId).toBeTruthy();
  expect(document.getElementById(panelId ?? '')).not.toBeNull();
  expect(screen.getByRole('heading', { level: 3, name: 'More details' }).contains(button)).toBe(
    true,
  );
  expect(screen.queryByRole('textbox', { name: 'Warranty' })).toBeNull();
});

test("clicking the toggle's button opens and closes its panel", async () => {
  const answer = readFixture<FormSchemaAnswer>(KINDS_FIXTURE);
  const warranty = getFixtureField('Warranty');
  renderAnswer(answer);
  await openKindsTab(answer);
  const button = await screen.findByRole('button', { name: 'More details' });
  fireEvent.click(button);
  expect(button.getAttribute('aria-expanded')).toBe('true');
  expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Warranty' }).value).toBe(
    warranty.state.value,
  );
  fireEvent.click(button);
  expect(button.getAttribute('aria-expanded')).toBe('false');
  expect(screen.queryByRole('textbox', { name: 'Warranty' })).toBeNull();
});

test('a toggle with startClosed false is open on load, at its heading level', async () => {
  const answer = readFixture<FormSchemaAnswer>(KINDS_FIXTURE);
  const toggle = getNamedField(answer, 'MoreDetails');
  toggle.data = { ...toggle.data, startClosed: false, headingLevel: 4 };
  renderAnswer(answer);
  await openKindsTab(answer);
  const button = await screen.findByRole('button', { name: 'More details' });
  expect(button.getAttribute('aria-expanded')).toBe('true');
  expect(screen.getByRole('heading', { level: 4, name: 'More details' }).contains(button)).toBe(
    true,
  );
  expect(screen.getByRole('textbox', { name: 'Warranty' })).toBeTruthy();
});

test('a toggle that holds a field with an error opens', async () => {
  const answer = readFixture<FormSchemaAnswer>(KINDS_FIXTURE);
  const error: ErrorItem = {
    type: 'error',
    code: 'validation_failed',
    value: 'Warranty is too long',
    field: 'Warranty',
    id: 0,
  };
  renderAnswer(answer, () => Promise.resolve({ errors: [error] }));
  await openKindsTab(answer);
  const button = await screen.findByRole('button', { name: 'More details' });
  expect(button.getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(getToggleButton().getAttribute('aria-expanded')).toBe('true'));
  expect(screen.getByRole('textbox', { name: 'Warranty' })).toBeTruthy();
  expect(screen.getByText('Warranty is too long')).toBeTruthy();
});

test('the selection group is a fieldset of radios with the selected item fields shown', async () => {
  const answer = readFixture<FormSchemaAnswer>(KINDS_FIXTURE);
  expect(answer.state.fields.find((entry) => entry.name === 'Delivery')?.value).toBe('pickup');
  renderAnswer(answer);
  await openKindsTab(answer);
  const group = await screen.findByRole('group', { name: 'Delivery' });
  expect(group.tagName).toBe('FIELDSET');
  const radios = within(group).getAllByRole<HTMLInputElement>('radio');
  expect(radios).toHaveLength(2);
  expect(radios.map((radio) => radio.value)).toEqual(['post', 'pickup']);
  const post = within(group).getByRole<HTMLInputElement>('radio', { name: 'By post' });
  const pickup = within(group).getByRole<HTMLInputElement>('radio', { name: 'Pick up' });
  expect(radios).toEqual([post, pickup]);
  expect(pickup.checked).toBe(true);
  expect(post.checked).toBe(false);
  expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Pickup store' }).value).toBe(
    'Jig store',
  );
  expect(screen.queryByRole('textbox', { name: 'Post code' })).toBeNull();
});

test("choosing a radio shows its item's fields and sets the value", async () => {
  const answer = readFixture<FormSchemaAnswer>(KINDS_FIXTURE);
  const onSubmit = captureSubmit();
  renderAnswer(answer, onSubmit);
  await openKindsTab(answer);
  fireEvent.click(await screen.findByRole('radio', { name: 'By post' }));
  expect(screen.getByRole<HTMLInputElement>('radio', { name: 'By post' }).checked).toBe(true);
  expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Pick up' }).checked).toBe(false);
  expect(screen.getByRole('textbox', { name: 'Post code' })).toBeTruthy();
  expect(screen.queryByRole('textbox', { name: 'Pickup store' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  const submission = onSubmit.mock.calls[0]?.[0];
  expect(submission?.values.Delivery).toBe('post');
  expect(submission?.dirtyNames).toContain('Delivery');
});

test('the fields of a hidden item keep their values', async () => {
  const answer = readFixture<FormSchemaAnswer>(KINDS_FIXTURE);
  const onSubmit = captureSubmit();
  renderAnswer(answer, onSubmit);
  await openKindsTab(answer);
  fireEvent.change(await screen.findByRole('textbox', { name: 'Pickup store' }), {
    target: { value: 'New store' },
  });
  fireEvent.click(screen.getByRole('radio', { name: 'By post' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Post code' }), {
    target: { value: '6011' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  const submission = onSubmit.mock.calls[0]?.[0];
  expect(submission?.values.Delivery).toBe('post');
  expect(submission?.values.PostCode).toBe('6011');
  expect(submission?.values.PickupStore).toBe('New store');
  expect(submission?.dirtyNames).toContain('Delivery');
  expect(submission?.dirtyNames).toContain('PostCode');
  expect(submission?.dirtyNames).toContain('PickupStore');
});

test("a closed toggle keeps its fields' values in the save", async () => {
  const answer = readFixture<FormSchemaAnswer>(KINDS_FIXTURE);
  const onSubmit = captureSubmit();
  renderAnswer(answer, onSubmit);
  await openKindsTab(answer);
  const button = await screen.findByRole('button', { name: 'More details' });
  fireEvent.click(button);
  fireEvent.change(screen.getByRole('textbox', { name: 'Warranty' }), {
    target: { value: 'Five years' },
  });
  fireEvent.click(button);
  expect(screen.queryByRole('textbox', { name: 'Warranty' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  const submission = onSubmit.mock.calls[0]?.[0];
  expect(submission?.values.Warranty).toBe('Five years');
  expect(submission?.dirtyNames).toContain('Warranty');
});

test('collectLeaves and the default values make the selection group one key', () => {
  const answer = readFixture<FormSchemaAnswer>(KINDS_FIXTURE);
  const leaves = collectLeaves(answer.schema.fields);
  const names = leaves.map((field) => field.name);
  ['Delivery', 'PostCode', 'PickupStore', 'Warranty'].forEach((name) => {
    expect(names.filter((candidate) => candidate === name)).toHaveLength(1);
  });
  ['MoreDetails', 'PostCodeGroup', 'PickupStoreGroup'].forEach((name) => {
    expect(names).not.toContain(name);
  });
  const defaults = buildDefaultValues(answer);
  expect(defaults.Delivery).toBe('pickup');
  expect(Object.keys(defaults)).not.toContain('MoreDetails');
  const delivery = leaves.find((field) => field.name === 'Delivery');
  expect(delivery).toBeDefined();
  expect(delivery && isSendable(delivery)).toBe(true);
});
