import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { ApiRecord } from '../../../contract/types';
import { flush } from '../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../fields/tests/fixtureField';
import { loadModule } from '../../../lib/modules/moduleLoader';
import {
  CLASS_NAME,
  CREATE_URL,
  EDIT,
  NEW,
  NEW_SCHEMA_URL,
  RECORD,
  RECORD_URL,
  SCHEMA_URL,
  answer,
  answerKey,
  createAnswers,
  editAnswers,
  renderEdit,
  seedFieldFiles,
  stubApi,
} from './recordHarness';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const TITLE = getFixtureField('Title');
const STOCK = getFixtureField('Stock');

const TOP = '/_resources/app/client/dist/slot-top.js';
const BOTTOM = '/_resources/app/client/dist/slot-bottom.js';
const ACTIONS = '/_resources/app/client/dist/slot-actions.js';
const SCHEMA_ONLY_TEXT = 'schema only slot';
const SCHEMA_ONLY = '/_resources/app/client/dist/slot-schema-only.js';

type SlotComponentProps = {
  record: ApiRecord | null;
  values: Record<string, unknown>;
  dirty: boolean;
};

const seedSlot = async (url: string, slot: string) => {
  const Component = ({ record, values, dirty }: SlotComponentProps) => {
    const text = `${slot} record=${record === null ? 'null' : String(record.ID)} dirty=${String(dirty)} title=${String(values.Title)}`;
    return <p>{text}</p>;
  };
  await loadModule(url, () => Promise.resolve({ default: Component }));
};

const seedSlots = async () => {
  await seedSlot(TOP, 'form-top');
  await seedSlot(BOTTOM, 'form-bottom');
  await seedSlot(ACTIONS, 'actions');
  const SchemaOnly = () => <p>{SCHEMA_ONLY_TEXT}</p>;
  await loadModule(SCHEMA_ONLY, () => Promise.resolve({ default: SchemaOnly }));
};

const SLOTS = { 'form-top': [TOP], 'form-bottom': [BOTTOM], actions: [ACTIONS] };

const lineOf = (slot: string, record: string, dirty: boolean, title: string) =>
  `${slot} record=${record} dirty=${String(dirty)} title=${title}`;

const follows = (first: HTMLElement, second: HTMLElement) =>
  Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

const expectSlots = async (record: string, dirty: boolean, title: string) => {
  const top = await screen.findByText(lineOf('form-top', record, dirty, title));
  const bottom = await screen.findByText(lineOf('form-bottom', record, dirty, title));
  const actions = await screen.findByText(lineOf('actions', record, dirty, title));
  return { top, bottom, actions };
};

test('edit mode renders form-top, form-bottom and actions from the record meta.slots, with live props', async () => {
  await seedSlots();
  await seedFieldFiles(EDIT);
  stubApi({
    ...editAnswers(),
    [answerKey('GET', RECORD_URL)]: answer({ ...RECORD, meta: { ...RECORD.meta, slots: SLOTS } }),
    [answerKey('GET', SCHEMA_URL)]: answer({
      ...EDIT,
      meta: {
        ...EDIT.meta,
        slots: { 'form-top': [SCHEMA_ONLY], 'form-bottom': [], actions: [] },
      },
    }),
  });
  renderEdit({ recordUrl: RECORD_URL });
  const titleBox = await screen.findByRole<HTMLInputElement>('textbox', { name: TITLE.title });
  const { top, bottom, actions } = await expectSlots(String(RECORD.ID), false, 'First record');
  expect(follows(top, titleBox)).toBe(true);
  expect(follows(screen.getByRole('spinbutton', { name: STOCK.title }), bottom)).toBe(true);
  expect(follows(screen.getByRole('button', { name: 'Save' }), actions)).toBe(true);
  await flush();
  expect(screen.queryByText(SCHEMA_ONLY_TEXT)).toBeNull();
  fireEvent.change(titleBox, { target: { value: 'Typed title' } });
  await expectSlots(String(RECORD.ID), true, 'Typed title');
});

test('create mode renders the three slots from the new-record schema meta with a null record', async () => {
  await seedSlots();
  await seedFieldFiles(NEW);
  stubApi({
    ...createAnswers(),
    [answerKey('GET', NEW_SCHEMA_URL)]: answer({ ...NEW, meta: { ...NEW.meta, slots: SLOTS } }),
  });
  renderEdit({ recordUrl: null, createUrl: CREATE_URL, className: CLASS_NAME });
  const titleBox = await screen.findByRole<HTMLInputElement>('textbox', { name: TITLE.title });
  const { top, bottom, actions } = await expectSlots('null', false, '');
  expect(follows(top, titleBox)).toBe(true);
  expect(follows(screen.getByRole('spinbutton', { name: STOCK.title }), bottom)).toBe(true);
  expect(follows(screen.getByRole('button', { name: 'Save' }), actions)).toBe(true);
  fireEvent.change(titleBox, { target: { value: 'New title' } });
  await expectSlots('null', true, 'New title');
});
