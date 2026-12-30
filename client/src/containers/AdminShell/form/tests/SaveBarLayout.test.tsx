import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import type {
  ApiRecord,
  ErrorEnvelope,
  ErrorItem,
  FormSchemaAnswer,
} from '../../../../contract/types';
import { readFixture } from '../../../../contract/tests/readFixture';
import DialogBody from '../../../../components/Modal/DialogBody';
import Modal from '../../../../components/Modal/Modal';
import { loadModule } from '../../../../lib/modules/moduleLoader';
import { FormEditScreen } from '../../FormEditScreen';
import { PlainAction, inTurn, renderHeld } from '../../tests/recordActionsHarness';
import {
  CLASS_NAME,
  CREATE_URL,
  EDIT,
  NEW,
  RECORD,
  RECORD_URL,
  VALIDATION,
  answer,
  answerKey,
  createAnswers,
  editAnswers,
  renderEdit,
  seedFieldFiles,
  stubApi,
  withIds,
  type Answers,
} from '../../tests/recordHarness';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

const PATCH_RECORD = answerKey('PATCH', RECORD_URL);
const CONFLICT = readFixture<ErrorEnvelope>('error.edit-conflict');
const MEMBER = readFixture<FormSchemaAnswer>('form-schema.security-member');
const DIALOG_URL = `${CREATE_URL}/2`;

const barOf = (element: Element) => element.closest('.record-save-bar');

/** The bar of the Save button, which must also hold every other element given */
const expectInSaveBar = (save: Element, ...others: Element[]) => {
  const bar = barOf(save);
  expect(bar).not.toBeNull();
  others.forEach((element) => expect(barOf(element)).toBe(bar));
  return bar;
};

const saveButton = () => screen.getByRole('button', { name: 'Save' });

const type = (box: HTMLElement, value: string) => fireEvent.change(box, { target: { value } });

const fieldItem = (field: string, value: string): ErrorItem => ({
  ...VALIDATION.errors[0],
  field,
  value,
});

const formItem = (value: string): ErrorItem => {
  const { field: omitted, ...item } = VALIDATION.errors[0];
  expect(omitted).toBe('Title');
  return { ...item, value };
};

const refusal = (...items: ErrorItem[]) => answer({ ...VALIDATION, errors: withIds(items) }, 422);

const open = async (overrides: Answers = {}) => {
  await seedFieldFiles(EDIT);
  const api = stubApi({ ...editAnswers(), ...overrides });
  const view = renderEdit({ recordUrl: RECORD_URL, recordActions: PlainAction });
  const titleBox = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Title' });
  return { api, view, titleBox };
};

const seedSlot = async (url: string, text: string) => {
  const Component = () => <p>{text}</p>;
  await loadModule(url, () => Promise.resolve({ default: Component }));
};

test('the actions, Delete, the actions slot and the status element are in one save bar, and the fields are not', async () => {
  const slots = {
    'form-top': ['/_resources/app/client/dist/bar-top.js'],
    'form-bottom': ['/_resources/app/client/dist/bar-bottom.js'],
    actions: ['/_resources/app/client/dist/bar-actions.js'],
  };
  await seedSlot(slots['form-top'][0], 'top slot');
  await seedSlot(slots['form-bottom'][0], 'bottom slot');
  await seedSlot(slots.actions[0], 'actions slot');
  const record: ApiRecord = { ...RECORD, meta: { ...RECORD.meta, slots } };
  const { view, titleBox } = await open({
    [answerKey('GET', RECORD_URL)]: answer(record),
  });
  const top = await screen.findByText('top slot');
  const bottom = await screen.findByText('bottom slot');
  const actions = await screen.findByText('actions slot');
  expect(view.container.querySelectorAll('.record-save-bar')).toHaveLength(1);
  const bar = expectInSaveBar(
    saveButton(),
    screen.getByRole('button', { name: 'Record action' }),
    screen.getByRole('button', { name: 'Delete' }),
    actions,
    screen.getByRole('status', { name: 'Form messages' }),
  );
  expect(barOf(titleBox)).toBeNull();
  expect(barOf(top)).toBeNull();
  expect(barOf(bottom)).toBeNull();
  expect(titleBox.compareDocumentPosition(bar!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test('the errors of a refused save are in the save bar and take the focus, also on the second refusal', async () => {
  const first = 'The record could not be saved.';
  const second = 'It failed again.';
  const { titleBox } = await open({
    [PATCH_RECORD]: inTurn(refusal(formItem(first)), refusal(formItem(second))),
  });
  const expectFocusedAlert = async (message: string) => {
    const alert = (await screen.findByText(message)).closest<HTMLElement>('[role="alert"]');
    expect(alert).not.toBeNull();
    expectInSaveBar(saveButton(), alert!);
    await waitFor(() => expect(document.activeElement).toBe(alert));
  };
  type(titleBox, 'Typed title');
  fireEvent.click(saveButton());
  await expectFocusedAlert(first);
  type(titleBox, 'Another title');
  fireEvent.click(saveButton());
  await expectFocusedAlert(second);
  expect(screen.queryByText(first)).toBeNull();
  expect(titleBox.value).toBe('Another title');
});

test('the edit conflict alert is in the save bar', async () => {
  const { titleBox } = await open({ [PATCH_RECORD]: answer(CONFLICT, 412) });
  type(titleBox, 'Typed title');
  fireEvent.click(saveButton());
  const text = await screen.findByText('This record changed since you opened it.');
  expectInSaveBar(
    saveButton(),
    text,
    screen.getByRole('button', { name: 'Reload' }),
    screen.getByRole('button', { name: 'Overwrite' }),
  );
});

test('a refused save focuses the first invalid field above the save bar and announces it in the bar', async () => {
  const { titleBox } = await open({
    [PATCH_RECORD]: refusal(
      fieldItem('Description', 'Description is wrong'),
      fieldItem('Title', 'Title is wrong'),
    ),
  });
  await screen.findByRole('textbox', { name: 'Description' });
  type(titleBox, 'Typed title');
  saveButton().focus();
  fireEvent.click(saveButton());
  await waitFor(() => expect(document.activeElement).toBe(titleBox));
  expect(titleBox.getAttribute('aria-invalid')).toBe('true');
  expect(barOf(titleBox)).toBeNull();
  const status = (await screen.findByText('Some fields need attention.')).closest<HTMLElement>(
    '[role="status"]',
  );
  expect(status).not.toBeNull();
  expectInSaveBar(saveButton(), status!);
});

const OPEN_DIALOG = 'Open dialog';
const DIALOG_TITLE = 'Edit member';

const DialogHost = () => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>
        {OPEN_DIALOG}
      </button>
      <Modal isOpen={isOpen} fade={false} title={DIALOG_TITLE}>
        <DialogBody>
          <FormEditScreen recordUrl={DIALOG_URL} />
        </DialogBody>
      </Modal>
    </>
  );
};

test('a form in a dialog has its own save bar, and its refused save focuses its own field', async () => {
  await seedFieldFiles(EDIT, MEMBER);
  stubApi({
    ...editAnswers(),
    [PATCH_RECORD]: refusal(fieldItem('Title', 'Title is wrong')),
    [answerKey('GET', DIALOG_URL)]: answer(RECORD),
    [answerKey('GET', `${DIALOG_URL}/schema`)]: answer(MEMBER),
    [answerKey('PATCH', DIALOG_URL)]: refusal(fieldItem('FirstName', 'First name is wrong')),
  });
  renderEdit({ recordUrl: RECORD_URL }, <DialogHost />);
  const titleBox = await screen.findByRole('textbox', { name: 'Title' });
  const pageSave = saveButton();
  type(titleBox, 'Typed title');
  fireEvent.click(pageSave);
  await waitFor(() => expect(titleBox.getAttribute('aria-invalid')).toBe('true'));
  fireEvent.click(screen.getByRole('button', { name: OPEN_DIALOG }));
  const dialog = await screen.findByRole('dialog');
  const firstName = await within(dialog).findByRole('textbox', { name: 'First Name' });
  type(firstName, 'Pata');
  const dialogSave = within(dialog).getByRole('button', { name: 'Save' });
  fireEvent.click(dialogSave);
  await waitFor(() => expect(document.activeElement).toBe(firstName));
  expect(titleBox.getAttribute('aria-invalid')).toBe('true');
  const dialogBar = expectInSaveBar(dialogSave);
  expect(dialog.contains(dialogBar)).toBe(true);
  expect(dialogBar).not.toBe(barOf(pageSave));
});

test('a read-only form has no save bar, and the bar comes back when the form can be edited', async () => {
  await seedFieldFiles(EDIT);
  stubApi(editAnswers());
  const { rerender } = renderHeld({ recordUrl: RECORD_URL, isReadOnly: true });
  await screen.findByRole('textbox', { name: 'Title' });
  const bars = () => document.querySelectorAll('.record-save-bar');
  expect(bars()).toHaveLength(0);
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  rerender({ recordUrl: RECORD_URL, isReadOnly: false });
  const save = await screen.findByRole('button', { name: 'Save' });
  expect(bars()).toHaveLength(1);
  expectInSaveBar(save);
  rerender({ recordUrl: RECORD_URL, isReadOnly: true });
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Save' })).toBeNull());
  expect(bars()).toHaveLength(0);
});

test('a create form has the same save bar', async () => {
  await seedFieldFiles(NEW);
  stubApi(createAnswers());
  renderEdit({ recordUrl: null, createUrl: CREATE_URL, className: CLASS_NAME });
  const titleBox = await screen.findByRole('textbox', { name: 'Title' });
  expectInSaveBar(saveButton(), screen.getByRole('status', { name: 'Form messages' }));
  expect(barOf(titleBox)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
});

test('the button of a toggle composite shows its closed and its open state, and keeps its name', async () => {
  await open();
  fireEvent.click(screen.getByRole('tab', { name: 'Kinds' }));
  const toggle = screen.getByRole('button', { name: 'More details' });
  const expectState = (isOpen: boolean) => {
    expect(toggle.getAttribute('aria-expanded')).toBe(String(isOpen));
    expect(screen.queryByRole('textbox', { name: 'Warranty' }) !== null).toBe(isOpen);
    expect(screen.getByRole('button', { name: 'More details' })).toBe(toggle);
  };
  // A CSS alternative text is not read by every name computation, so the marker is an element that is hidden from it
  expect(toggle.querySelector('[aria-hidden="true"]')).not.toBeNull();
  expectState(false);
  fireEvent.click(toggle);
  expectState(true);
  fireEvent.click(toggle);
  expectState(false);
});
