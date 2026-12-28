import { useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import {
  answerRoutes,
  childrenRequest,
  createList,
  findItem,
  getItem,
  LIST_URL,
  mockSize,
  readInvalidPagingErrors,
  readRequests,
  restoreProperties,
  rootRequest,
} from '../../containers/AdminShell/tree/tests/treeHarness';
import Modal from '../../components/Modal/Modal';
import type { FormField } from '../../contract/types';
import { ApiError, callApi } from '../../lib/api/api';
import ApiTreePicker from '../ApiTreePicker';
import type { FieldProps } from '../types';
import { getFixtureField } from './fixtureField';
import { renderField } from './pickerHarness';

vi.mock('../../lib/api/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api/api')>()),
  callApi: vi.fn(),
}));

beforeEach(() => mockSize(20000));

afterEach(() => {
  cleanup();
  restoreProperties();
});

const FIXTURE = 'form-schema.pages-tree-pickers';

const getSingleField = (): FormField => getFixtureField('LinkedID', FIXTURE).field;

const getMultipleField = (): FormField => getFixtureField('LinkedPages', FIXTURE).field;

const withSelected = (field: FormField, selected: Array<{ ID: number; Title: string }>) => {
  const { picker } = field.data;
  if (typeof picker !== 'object' || picker === null) {
    throw new Error(`The field ${field.name} has no picker`);
  }
  return { ...field, data: { ...field.data, picker: { ...picker, selected } } };
};

const answerTree = () =>
  answerRoutes([
    [rootRequest(), () => createList([1, 2, 3], { parents: [2] })],
    [childrenRequest(2), () => createList([21])],
  ]);

const StatefulPicker = (props: FieldProps) => {
  const [value, setValue] = useState(props.value);
  return (
    <ApiTreePicker
      {...props}
      value={value}
      onChange={(next) => {
        setValue(next);
        props.onChange(next);
      }}
    />
  );
};

const getChoose = (title = 'Linked page') =>
  screen.getByRole<HTMLButtonElement>('button', { name: `Choose: ${title}` });

const queryButton = (name: string) => screen.queryByRole('button', { name });

const clickButton = (name: string) => userEvent.click(screen.getByRole('button', { name }));

const clickItem = (title: string) => userEvent.click(getItem(title));

const readSelected = (...titles: string[]) =>
  titles.map((title) => getItem(title).getAttribute('aria-selected'));

const expectClosed = (title = 'Linked page') => {
  expect(screen.queryByRole('tree')).toBeNull();
  expect(getChoose(title).getAttribute('aria-expanded')).toBe('false');
};

const expectOpen = (title = 'Linked page') => {
  expect(screen.getByRole('tree')).toBeTruthy();
  expect(getChoose(title).getAttribute('aria-expanded')).toBe('true');
};

test.each([
  { name: 'a single ID', isMultiple: false, selected: undefined, value: 1, shown: 'About us' },
  { name: 'a single 0', isMultiple: false, selected: undefined, value: 0, shown: 'Top level' },
  {
    name: 'a single empty string',
    isMultiple: false,
    selected: undefined,
    value: '',
    shown: 'Top level',
  },
  { name: 'a single ID without a title', isMultiple: false, selected: [], value: 99, shown: '#99' },
  { name: 'an empty list', isMultiple: true, selected: undefined, value: [], shown: 'None' },
  {
    name: 'a list in value order',
    isMultiple: true,
    selected: [
      { ID: 1, Title: 'About us' },
      { ID: 2, Title: 'Contact us' },
    ],
    value: [2, 1],
    shown: 'Contact us, About us',
  },
  {
    name: 'a list with an ID without a title',
    isMultiple: true,
    selected: [
      { ID: 1, Title: 'About us' },
      { ID: 2, Title: 'Contact us' },
    ],
    value: [1, 99],
    shown: 'About us, #99',
  },
])(
  'ApiTreePicker shows the chosen titles and reads nothing before it opens: $name',
  async ({ isMultiple, selected, value, shown }) => {
    answerTree();
    const base = isMultiple ? getMultipleField() : getSingleField();
    const field = selected ? withSelected(base, selected) : base;
    const { onChange, title } = renderField(ApiTreePicker, field, { value });
    await act(async () => {});
    expect(screen.getByText(shown, { exact: true })).toBeTruthy();
    expectClosed(title);
    expect(callApi).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  },
);

test('ApiTreePicker shows the titles of a schema that was read again', () => {
  const renderPicker = (ID: number, Title: string) => (
    <ApiTreePicker
      {...withSelected(getSingleField(), [{ ID, Title }])}
      value={ID}
      onChange={vi.fn()}
      onBlur={vi.fn()}
      message={null}
      readOnly={false}
      describedBy={undefined}
    />
  );
  const { rerender } = render(renderPicker(1, 'About us'));
  rerender(renderPicker(5, 'Other page'));
  expect(screen.getByText('Other page')).toBeTruthy();
});

test('ApiTreePicker has one button, which is the control of the field', () => {
  const field = getSingleField();
  renderField(ApiTreePicker, field, { value: 1, describedBy: 'x-description' });
  expect(screen.getAllByRole('button')).toHaveLength(1);
  const button = getChoose();
  expect(button.textContent).toBe('Choose');
  expect(button.id).toBe(field.id);
  expect(button.getAttribute('aria-expanded')).toBe('false');
  expect(button.getAttribute('aria-describedby')).toBe('x-description');
  cleanup();
  renderField(ApiTreePicker, field, { value: 1 });
  expect(getChoose().hasAttribute('aria-describedby')).toBe(false);
});

test('ApiTreePicker opens the tree with the Choose button and closes it again', async () => {
  answerTree();
  const clients: QueryClient[] = [];
  const CapturingPicker = (props: FieldProps) => {
    clients.push(useQueryClient());
    return <ApiTreePicker {...props} />;
  };
  const { onChange, onBlur } = renderField(CapturingPicker, getSingleField(), { value: 1 });
  await userEvent.click(getChoose());
  await findItem('Page 1');
  expectOpen();
  expect(screen.getByRole('tree', { name: 'Linked page' })).toBeTruthy();
  expect(readRequests()).toEqual([rootRequest()]);
  const queryKeys = clients[0]
    .getQueryCache()
    .getAll()
    .map((query) => query.queryKey);
  expect(queryKeys).toEqual([['treepicker', LIST_URL, 'root']]);
  expect(readSelected('Page 1', 'Page 2')).toEqual(['true', 'false']);
  expect(onBlur).not.toHaveBeenCalled();
  await userEvent.click(getChoose());
  expectClosed();
  expect(document.activeElement).toBe(getChoose());
  expect(onBlur).toHaveBeenCalledTimes(1);
  expect(onChange).not.toHaveBeenCalled();
});

test('ApiTreePicker sends the ID of a single choice, shows its title and closes', async () => {
  answerTree();
  const { onChange, onBlur } = renderField(StatefulPicker, getSingleField(), { value: 1 });
  await userEvent.click(getChoose());
  await findItem('Page 2');
  await clickButton('Expand Page 2');
  await findItem('Page 21');
  expect(onChange).not.toHaveBeenCalled();
  expectOpen();
  await clickItem('Page 21');
  expect(onChange.mock.calls).toEqual([[21]]);
  expectClosed();
  expect(screen.getByText('Page 21')).toBeTruthy();
  expect(screen.queryByText('About us')).toBeNull();
  expect(document.activeElement).toBe(getChoose());
  expect(onBlur).toHaveBeenCalledTimes(1);
});

test('ApiTreePicker sends 0 for "Top level" and closes', async () => {
  answerTree();
  const { onChange, onBlur } = renderField(StatefulPicker, getSingleField(), { value: 1 });
  await userEvent.click(getChoose());
  await findItem('Page 1');
  expect(queryButton('Done')).toBeNull();
  await clickButton('Top level');
  expect(onChange.mock.calls).toEqual([[0]]);
  expectClosed();
  expect(screen.getByText('Top level')).toBeTruthy();
  expect(document.activeElement).toBe(getChoose());
  expect(onBlur).toHaveBeenCalledTimes(1);
});

test('ApiTreePicker sends the growing list of many choices and stays open until "Done"', async () => {
  answerTree();
  const { onChange, onBlur } = renderField(StatefulPicker, getMultipleField(), { value: [] });
  await userEvent.click(getChoose('Linked pages'));
  await findItem('Page 3');
  await clickItem('Page 3');
  await clickItem('Page 1');
  expect(onChange.mock.calls).toEqual([[[3]], [[3, 1]]]);
  expectOpen('Linked pages');
  expect(queryButton('Top level')).toBeNull();
  expect(readSelected('Page 3', 'Page 1', 'Page 2')).toEqual(['true', 'true', 'false']);
  expect(onBlur).not.toHaveBeenCalled();
  await clickButton('Done');
  expectClosed('Linked pages');
  expect(screen.getByText('Page 3, Page 1')).toBeTruthy();
  expect(onChange).toHaveBeenCalledTimes(2);
  expect(document.activeElement).toBe(getChoose('Linked pages'));
  expect(onBlur).toHaveBeenCalledTimes(1);
});

test('ApiTreePicker removes a chosen item that is chosen again', async () => {
  answerTree();
  const field = withSelected(getMultipleField(), [
    { ID: 1, Title: 'Page 1' },
    { ID: 2, Title: 'Page 2' },
  ]);
  const { onChange } = renderField(StatefulPicker, field, { value: [1, 2] });
  await userEvent.click(getChoose('Linked pages'));
  await findItem('Page 1');
  await clickItem('Page 1');
  await clickItem('Page 2');
  await clickButton('Done');
  expect(onChange.mock.calls).toEqual([[[2]], [[]]]);
  expect(screen.getByText('None')).toBeTruthy();
});

test('ApiTreePicker keeps a linked ID that it has no title for when it adds a choice', async () => {
  answerTree();
  const field = withSelected(getMultipleField(), []);
  const { onChange } = renderField(StatefulPicker, field, { value: [99] });
  await userEvent.click(getChoose('Linked pages'));
  await findItem('Page 1');
  await clickItem('Page 1');
  await clickButton('Done');
  expect(onChange.mock.calls).toEqual([[[99, 1]]]);
  expect(screen.getByText('#99, Page 1')).toBeTruthy();
});

test.each([
  { name: 'read-only', isReadOnly: true, isDisabled: false },
  { name: 'disabled', isReadOnly: false, isDisabled: true },
])('ApiTreePicker does not open when $name', async ({ isReadOnly, isDisabled }) => {
  answerTree();
  const field = isDisabled ? { ...getSingleField(), disabled: true } : getSingleField();
  const { onChange, onBlur } = renderField(ApiTreePicker, field, {
    value: 1,
    readOnly: isReadOnly,
  });
  await userEvent.click(getChoose());
  await act(async () => {});
  expect(getChoose().disabled).toBe(true);
  expectClosed();
  expect(screen.getByText('About us')).toBeTruthy();
  expect(callApi).not.toHaveBeenCalled();
  expect(onChange).not.toHaveBeenCalled();
  expect(onBlur).not.toHaveBeenCalled();
});

test('ApiTreePicker closes on Escape from the button and from the tree', async () => {
  answerTree();
  const { onChange, onBlur } = renderField(ApiTreePicker, getMultipleField(), { value: [] });
  const choose = getChoose('Linked pages');
  act(() => choose.focus());
  await userEvent.keyboard('{Escape}');
  expect(onBlur).not.toHaveBeenCalled();
  await userEvent.click(choose);
  await findItem('Page 2');
  await userEvent.keyboard('{Escape}');
  expectClosed('Linked pages');
  expect(document.activeElement).toBe(getChoose('Linked pages'));
  expect(onBlur).toHaveBeenCalledTimes(1);
  await userEvent.click(getChoose('Linked pages'));
  await findItem('Page 2');
  act(() => getItem('Page 2').focus());
  await userEvent.keyboard('{Escape}');
  expectClosed('Linked pages');
  expect(document.activeElement).toBe(getChoose('Linked pages'));
  expect(onBlur).toHaveBeenCalledTimes(2);
  expect(onChange).not.toHaveBeenCalled();
});

// Reactstrap's Modal reads `keyCode`, which user-event does not send
const pressEscape = () => {
  const init = { key: 'Escape', code: 'Escape', keyCode: 27 };
  fireEvent.keyDown(document.activeElement!, init);
  fireEvent.keyUp(document.activeElement!, init);
};

test('Escape in an open ApiTreePicker leaves the dialog around it open', async () => {
  answerTree();
  const onClosed = vi.fn();
  const ModalPicker = (props: FieldProps) => (
    <Modal isOpen onClosed={onClosed}>
      <ApiTreePicker {...props} />
    </Modal>
  );
  renderField(ModalPicker, getSingleField(), { value: 1 });
  await userEvent.click(getChoose());
  await findItem('Page 2');
  pressEscape();
  expectClosed();
  expect(onClosed).not.toHaveBeenCalled();
  pressEscape();
  expect(onClosed).toHaveBeenCalledTimes(1);
});

test('ApiTreePicker shows the message of a failed read and changes nothing', async () => {
  answerRoutes([
    [
      rootRequest(),
      () => {
        throw new ApiError(403, [
          {
            ...readInvalidPagingErrors()[0],
            code: 'forbidden',
            value: 'You cannot view this list.',
          },
        ]);
      },
    ],
  ]);
  const { onChange } = renderField(ApiTreePicker, getSingleField(), { value: 1 });
  await userEvent.click(getChoose());
  expect((await screen.findByRole('alert')).textContent).toBe('You cannot view this list.');
  expect(screen.getByText('About us')).toBeTruthy();
  expect(queryButton('Top level')).not.toBeNull();
  expect(onChange).not.toHaveBeenCalled();
});
