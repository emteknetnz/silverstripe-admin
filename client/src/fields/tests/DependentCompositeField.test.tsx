import { render, screen, cleanup, fireEvent, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { FormField, FormSchemaAnswer } from '../../contract/types';
import { readFixture } from '../../contract/tests/readFixture';
import { FormStateProvider } from '../../lib/form/FormStateProvider';
import type { SubmitResult, Submission } from '../../lib/form/context';
import { buildDefaultValues } from '../../containers/AdminShell/form/recordValues';
import { SchemaForm } from '../../containers/AdminShell/form/SchemaForm';
import {
  QueryHost,
  Submit,
  fieldImporter,
} from '../../containers/AdminShell/form/tests/formHarness';
import { getFixtureField } from './fixtureField';

afterEach(cleanup);

const FIXTURE = 'form-schema.fields-record-edit';

const findByName = (fields: FormField[], name: string): FormField[] =>
  fields.flatMap((field) => [
    ...(field.name === name ? [field] : []),
    ...findByName(field.children ?? [], name),
  ]);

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

const getAppearance = (answer: FormSchemaAnswer): FormField => {
  const found = findByName(answer.schema.fields, 'Appearance');
  if (found.length !== 1 || !found[0]) {
    throw new Error(`The fixture has ${found.length} fields named Appearance`);
  }
  return found[0];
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

const openKindsTab = async (answer: FormSchemaAnswer) => {
  const tab = findById(answer.schema.fields, 'Root_Kinds');
  if (typeof tab?.title !== 'string') {
    throw new Error('The fixture has no Root_Kinds tab with a text title');
  }
  fireEvent.click(await screen.findByRole('tab', { name: tab.title }));
};

test('the children render as served, inside one group named by the legend', async () => {
  const answer = readFixture<FormSchemaAnswer>(FIXTURE);
  const colour = getFixtureField('Colour');
  const finish = getFixtureField('Finish');
  renderAnswer(answer);
  await openKindsTab(answer);
  const group = await screen.findByRole('group', { name: 'Appearance' });
  expect(group.tagName).toBe('FIELDSET');
  const boxes = within(group).getAllByRole<HTMLInputElement>('textbox');
  expect(boxes).toHaveLength(2);
  expect(boxes.map((box) => box.getAttribute('id'))).toEqual([colour.field.id, finish.field.id]);
  expect(within(group).getByRole<HTMLInputElement>('textbox', { name: colour.title }).value).toBe(
    'Blue',
  );
  expect(within(group).getByRole<HTMLInputElement>('textbox', { name: finish.title }).value).toBe(
    'Gloss',
  );
  expect(colour.state.value).toBe('Blue');
  expect(finish.state.value).toBe('Gloss');
});

test('the recorded schema serves the composite with its two children and no field action URL', () => {
  const answer = readFixture<FormSchemaAnswer>(FIXTURE);
  const field = getAppearance(answer);
  expect(field.component).toBe('DependentCompositeField');
  expect((field.children ?? []).map((child) => child.name)).toEqual(['Colour', 'Finish']);
  expect(Object.keys(field.data)).not.toContain('updateChildrenURL');
  expect(JSON.stringify(answer)).not.toContain('updateChildrenURL');
});

test('with neither a legend nor a title the children render in a plain group with no fieldset', async () => {
  const answer = readFixture<FormSchemaAnswer>(FIXTURE);
  const colour = getFixtureField('Colour');
  const finish = getFixtureField('Finish');
  const composite = structuredClone(getAppearance(answer));
  composite.title = null;
  composite.data = { ...composite.data, legend: null };
  answer.schema.fields = [composite];
  const { container } = renderAnswer(answer);
  const colourBox = await screen.findByRole('textbox', { name: colour.title });
  const finishBox = screen.getByRole('textbox', { name: finish.title });
  expect(screen.queryByRole('group')).toBeNull();
  expect(container.querySelector('fieldset')).toBeNull();
  expect(
    Array.from(container.querySelectorAll('div')).some(
      (element) => element.contains(colourBox) && element.contains(finishBox),
    ),
  ).toBe(true);
});

test('values typed into both children save as their own keys, with no container key', async () => {
  const answer = readFixture<FormSchemaAnswer>(FIXTURE);
  const colour = getFixtureField('Colour');
  const finish = getFixtureField('Finish');
  const onSubmit = vi.fn((submission: Submission) => {
    void submission;
    return Promise.resolve(undefined);
  });
  renderAnswer(answer, onSubmit);
  await openKindsTab(answer);
  fireEvent.change(await screen.findByRole('textbox', { name: colour.title }), {
    target: { value: 'Red' },
  });
  fireEvent.change(screen.getByRole('textbox', { name: finish.title }), {
    target: { value: 'Matte' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  const submission = onSubmit.mock.calls[0]?.[0];
  expect(submission?.values.Colour).toBe('Red');
  expect(submission?.values.Finish).toBe('Matte');
  expect(submission?.dirtyNames).toContain('Colour');
  expect(submission?.dirtyNames).toContain('Finish');
  expect(Object.keys(submission?.values ?? {})).not.toContain('Appearance');
});
