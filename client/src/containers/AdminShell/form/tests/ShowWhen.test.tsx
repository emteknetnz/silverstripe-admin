import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import type { FormField, FormSchemaAnswer } from '../../../../contract/types';
import { readFixture } from '../../../../contract/tests/readFixture';
import { answerApi, openMenu } from '../../../../fields/tests/pickerHarness';
import { FormStateProvider } from '../../../../lib/form/FormStateProvider';
import type { SubmitResult, Submission } from '../../../../lib/form/context';
import { ModalHost } from '../../ModalHost';
import { openModal } from '../../services';
import { buildDefaultValues, omitField } from '../recordValues';
import { SchemaForm } from '../SchemaForm';
import { QueryHost, Submit, fieldImporter } from './formHarness';

vi.mock('../../../../lib/api/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../lib/api/api')>()),
  callApi: vi.fn(),
}));

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

const EDIT = 'form-schema.fields-record-edit';
const SETTINGS = 'form-schema.page-settings';
const VIEW = 'Who can view this page?';
const EDITING = 'Who can edit this page?';
const ONLY_GROUPS = 'Only these groups (choose from list)';
const ONLY_USERS = 'Only these users (choose from list)';
const PICKERS = ['Viewer Groups', 'Viewer Users', 'Editor Groups', 'Editor Users'];

type Queries = Pick<typeof screen, 'queryByRole' | 'queryAllByText'>;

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

const getByName = (answer: FormSchemaAnswer, name: string): FormField => {
  const found = findByName(answer.schema.fields, name);
  if (!found) {
    throw new Error(`The fixture has no field ${name}`);
  }
  return found;
};

const setShowWhen = (answer: FormSchemaAnswer, name: string, field: string, values: string[]) => {
  const target = getByName(answer, name);
  target.data = { ...target.data, showWhen: { field, values } };
};

const buildEdit = (name: string, field: string, values: string[]): FormSchemaAnswer => {
  const answer = readFixture<FormSchemaAnswer>(EDIT);
  setShowWhen(answer, name, field, values);
  return answer;
};

const buildSettings = (pickers: Array<[string, string, string]>): FormSchemaAnswer => {
  const answer = omitField(readFixture<FormSchemaAnswer>(SETTINGS), 'ParentID');
  pickers.forEach(([name, field, value]) => setShowWhen(answer, name, field, [value]));
  return answer;
};

const buildHost = (
  answer: FormSchemaAnswer,
  onSubmit: (submission: Submission) => Promise<SubmitResult> = () => Promise.resolve(undefined),
) => (
  <QueryHost>
    <FormStateProvider defaultValues={buildDefaultValues(answer)} onSubmit={onSubmit}>
      <SchemaForm schema={answer} importer={fieldImporter} />
      <Submit />
    </FormStateProvider>
  </QueryHost>
);

/** No control, and no title or description outside a `hidden` element */
const expectHidden = (
  role: string,
  name: string,
  texts: string[] = [name],
  queries: Queries = screen,
) => {
  expect(queries.queryByRole(role, { name })).toBeNull();
  texts
    .flatMap((text) => queries.queryAllByText(text))
    .forEach((element) => expect(element.closest('[hidden]')).not.toBeNull());
};

const isTextShown = (text: string): boolean =>
  screen.queryAllByText(text).some((element) => !element.closest('[hidden]'));

const findStock = () => screen.findByRole<HTMLInputElement>('spinbutton', { name: 'Stock' });

const findCategory = () => screen.findByRole('combobox', { name: 'Category' });

const choose = (select: HTMLElement, value: string) =>
  fireEvent.change(select, { target: { value } });

const send = () => fireEvent.click(screen.getByRole('button', { name: 'Send' }));

const chooseRadio = async (group: string, name: string) => {
  const radios = await screen.findByRole('radiogroup', { name: group });
  fireEvent.click(await within(radios).findByRole('radio', { name }));
};

const expectPickers = async (shown: string[]) => {
  for (const name of PICKERS) {
    if (shown.includes(name)) {
      expect(await screen.findByRole('combobox', { name })).toBeTruthy();
    } else {
      expectHidden('combobox', name);
    }
  }
};

test('a field shows only for the values it names, and its label and description go with it', async () => {
  const answer = buildEdit('Stock', 'Category', ['Alpha', 'Gamma']);
  getByName(answer, 'Stock').description = 'Count the boxes';
  render(buildHost(answer));
  const category = await findCategory();
  const expectStockHidden = () => expectHidden('spinbutton', 'Stock', ['Stock', 'Count the boxes']);
  expectStockHidden();
  expect(screen.getByRole('textbox', { name: 'Title' })).toBeTruthy();
  choose(category, 'Gamma');
  expect(await findStock()).toBeTruthy();
  expect(isTextShown('Count the boxes')).toBe(true);
  expect(screen.getByRole('textbox', { name: 'Title' })).toBeTruthy();
  choose(category, 'Beta');
  expectStockHidden();
  expect(screen.getByRole('textbox', { name: 'Title' })).toBeTruthy();
  choose(category, 'Alpha');
  expect(await findStock()).toBeTruthy();
  expect(screen.getByRole('textbox', { name: 'Title' })).toBeTruthy();
});

test('a hidden changed value is kept, sent and shown again', async () => {
  const onSubmit = vi
    .fn<(submission: Submission) => Promise<SubmitResult>>()
    .mockResolvedValue(undefined);
  render(buildHost(buildEdit('Stock', 'Category', ['Beta']), onSubmit));
  const category = await findCategory();
  fireEvent.change(await findStock(), { target: { value: '7' } });
  choose(category, 'Alpha');
  expectHidden('spinbutton', 'Stock');
  send();
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  const [submission] = onSubmit.mock.calls[0];
  expect([...submission.dirtyNames].sort()).toEqual(['Category', 'Stock']);
  expect(submission.values.Stock).toBe(7);
  expect(submission.values.Category).toBe('Alpha');
  choose(category, 'Beta');
  expect((await findStock()).value).toBe('7');
});

test('a hidden field that did not change is not sent', async () => {
  const onSubmit = vi
    .fn<(submission: Submission) => Promise<SubmitResult>>()
    .mockResolvedValue(undefined);
  render(buildHost(buildEdit('Stock', 'Category', ['Beta']), onSubmit));
  const category = await findCategory();
  await findStock();
  choose(category, 'Alpha');
  expectHidden('spinbutton', 'Stock');
  send();
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  const [submission] = onSubmit.mock.calls[0];
  expect(submission.dirtyNames).toEqual(['Category']);
  expect(submission.values.Stock).toBe(5);
});

test.each([
  { name: 'a controlling field that no schema has', controller: 'Nope', omitted: null },
  {
    name: 'a controlling field with a state entry only',
    controller: 'Category',
    omitted: 'Category',
  },
])('a field with $name always shows', async ({ controller, omitted }) => {
  const built = buildEdit('Stock', controller, ['Alpha']);
  render(buildHost(omitted ? omitField(built, omitted) : built));
  expect((await findStock()).value).toBe('5');
  expect(screen.queryByRole('combobox', { name: 'Category' }) === null).toBe(omitted !== null);
});

test('a field in another tab follows the choice', async () => {
  render(buildHost(buildEdit('Email', 'Category', ['Gamma'])));
  const openTab = async (name: string) =>
    fireEvent.click(await screen.findByRole('tab', { name: new RegExp(`^${name}`) }));
  const openKinds = async () => {
    await openTab('Kinds');
    expect(await screen.findByRole('textbox', { name: 'Website' })).toBeTruthy();
  };
  await openKinds();
  expectHidden('textbox', 'Email');
  await openTab('Main');
  choose(await findCategory(), 'Gamma');
  await openKinds();
  const email = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Email' });
  expect(email.value).toBe('first@example.com');
  await openTab('Main');
  choose(await findCategory(), 'Beta');
  await openKinds();
  expectHidden('textbox', 'Email');
});

const DialogForm = ({ answer }: { answer: FormSchemaAnswer; onClose: () => void }) =>
  buildHost(answer);

test('a field follows the choice in a dialog', async () => {
  render(<ModalHost />);
  act(() => {
    void openModal(
      DialogForm,
      { answer: buildEdit('Stock', 'Category', ['Alpha', 'Gamma']) },
      { title: 'Choose a category' },
    );
  });
  const dialog = within(await screen.findByRole('dialog'));
  const category = await dialog.findByRole('combobox', { name: 'Category' });
  expectHidden('spinbutton', 'Stock', ['Stock'], dialog);
  choose(category, 'Gamma');
  expect(await dialog.findByRole('spinbutton', { name: 'Stock' })).toBeTruthy();
  choose(category, 'Beta');
  expectHidden('spinbutton', 'Stock', ['Stock'], dialog);
  expect(screen.getByRole('dialog')).toBeTruthy();
});

test('a hidden field with an error shows until the error clears', async () => {
  const onSubmit = vi
    .fn<(submission: Submission) => Promise<SubmitResult>>()
    .mockResolvedValueOnce({
      errors: [{ id: 1, code: 'value_not_allowed', field: 'Stock', value: 'Stock is wrong' }],
    })
    .mockResolvedValue(undefined);
  render(buildHost(buildEdit('Stock', 'Category', ['Alpha']), onSubmit));
  const category = await screen.findByRole<HTMLSelectElement>('combobox', { name: 'Category' });
  expectHidden('spinbutton', 'Stock');
  send();
  expect(await findStock()).toBeTruthy();
  expect(isTextShown('Stock is wrong')).toBe(true);
  expect(category.value).toBe('Beta');
  send();
  await waitFor(() => expect(screen.queryByRole('spinbutton', { name: 'Stock' })).toBeNull());
  expectHidden('spinbutton', 'Stock');
  expect(isTextShown('Stock is wrong')).toBe(false);
  expect(category.value).toBe('Beta');
});

test('a picker shown again still names the record chosen before it was hidden', async () => {
  answerApi(() => ({ items: [{ ID: 3, Title: 'Reviewers' }], total: 1, limit: 20, offset: 0 }));
  const answer = buildSettings([['ViewerGroups', 'CanViewType', 'OnlyTheseUsers']]);
  render(buildHost(answer));
  await screen.findByRole('radiogroup', { name: VIEW });
  expectHidden('combobox', 'Viewer Groups');
  await chooseRadio(VIEW, ONLY_GROUPS);
  await screen.findByRole('combobox', { name: 'Viewer Groups' });
  openMenu('Viewer Groups');
  await userEvent.click(await screen.findByRole('option', { name: 'Reviewers' }));
  expect(screen.getByRole('button', { name: 'Remove Reviewers' })).toBeTruthy();
  await chooseRadio(VIEW, 'Anyone');
  expectHidden('combobox', 'Viewer Groups');
  expect(screen.queryByRole('button', { name: 'Remove Reviewers' })).toBeNull();
  await chooseRadio(VIEW, ONLY_GROUPS);
  expect(await screen.findByRole('button', { name: 'Remove Reviewers' })).toBeTruthy();
});

test('the settings form shows only the picker of each choice', async () => {
  const answer = buildSettings([
    ['ViewerGroups', 'CanViewType', 'OnlyTheseUsers'],
    ['ViewerMembers', 'CanViewType', 'OnlyTheseMembers'],
    ['EditorGroups', 'CanEditType', 'OnlyTheseUsers'],
    ['EditorMembers', 'CanEditType', 'OnlyTheseMembers'],
  ]);
  render(buildHost(answer));
  await screen.findByRole('radiogroup', { name: VIEW });
  await expectPickers([]);
  await chooseRadio(VIEW, ONLY_GROUPS);
  await expectPickers(['Viewer Groups']);
  await chooseRadio(VIEW, ONLY_USERS);
  await expectPickers(['Viewer Users']);
  await chooseRadio(EDITING, ONLY_GROUPS);
  await expectPickers(['Viewer Users', 'Editor Groups']);
});

test('a schema that is read again changes what shows', async () => {
  const first = buildEdit('Stock', 'Category', ['Alpha']);
  const second = structuredClone(first);
  const entry = second.state.fields.find((state) => state.name === 'Category');
  if (!entry) {
    throw new Error('The fixture has no state entry for Category');
  }
  entry.value = 'Alpha';
  const third = structuredClone(second);
  setShowWhen(third, 'Stock', 'Category', ['Gamma']);
  const { rerender } = render(buildHost(first));
  await findCategory();
  expectHidden('spinbutton', 'Stock');
  rerender(buildHost(second));
  expect(await findStock()).toBeTruthy();
  rerender(buildHost(third));
  await waitFor(() => expect(screen.queryByRole('spinbutton', { name: 'Stock' })).toBeNull());
  expectHidden('spinbutton', 'Stock');
});
