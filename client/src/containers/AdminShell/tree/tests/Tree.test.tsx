import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ApiError } from '../../../../lib/api/api';
import { Tree } from '../Tree';
import {
  answerRoutes,
  childrenRequest,
  createList,
  findItem,
  getItem,
  LIST_URL,
  mockProperty,
  mockSize,
  readInvalidPagingErrors,
  readRequests,
  renderTree,
  restoreProperties,
  rootRequest,
} from './treeHarness';

vi.mock('../../../../lib/api/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../lib/api/api')>()),
  callApi: vi.fn(),
}));

beforeEach(() => mockSize(20000));

afterEach(() => {
  cleanup();
  restoreProperties();
});

const queryItem = (title: string) => screen.queryByRole('treeitem', { name: title });
const getButton = (name: string) => screen.getByRole('button', { name });
const queryButton = (name: string) => screen.queryByRole('button', { name });

const readAttributes = (title: string, names: string[]) =>
  names.map((name) => getItem(title).getAttribute(name));

const createError = (value: string) =>
  new ApiError(403, [{ ...readInvalidPagingErrors()[0], code: 'forbidden', value }]);

/** Pages 1 and 2, where page 2 has the child 21 */
const answerBranch = () => {
  const root = createList([1, 2], { parents: [2] });
  answerRoutes([
    [rootRequest(), () => root],
    [childrenRequest(2), () => createList([21])],
  ]);
  return root;
};

test('Tree gives its items roles, names and positions', async () => {
  answerRoutes([[rootRequest(), () => createList([1, 2, 3], { parents: [2] })]]);
  renderTree();
  await findItem('Page 1');
  const tree = screen.getByRole('tree', { name: 'Pages' });
  expect(tree.hasAttribute('aria-multiselectable')).toBe(false);
  const positions = ['aria-level', 'aria-setsize', 'aria-posinset'];
  expect(readAttributes('Page 1', positions)).toEqual(['1', '3', '1']);
  expect(readAttributes('Page 2', positions)).toEqual(['1', '3', '2']);
  expect(readAttributes('Page 3', positions)).toEqual(['1', '3', '3']);
  expect(getItem('Page 2').getAttribute('aria-expanded')).toBe('false');
  expect(getItem('Page 1').hasAttribute('aria-expanded')).toBe(false);
  expect(getItem('Page 3').hasAttribute('aria-expanded')).toBe(false);
  ['Page 1', 'Page 2', 'Page 3'].forEach((title) => {
    expect(readAttributes(title, ['aria-selected', 'aria-current'])).toEqual([null, null]);
  });
  expect(readRequests()).toEqual([rootRequest()]);
});

test('Tree opens to the active item and marks it as current', async () => {
  answerRoutes([
    [rootRequest({ at: '2' }), () => createList([1, 2], { parents: [2] })],
    [
      childrenRequest(2, { at: '205' }),
      () => createList([201, 202, 203, 204, 205], { offset: 200, total: 205 }),
    ],
  ]);
  const { queryClient } = renderTree({
    activeId: 205,
    ancestors: [2],
    queryKeyPrefix: ['pagetree'],
  });
  await findItem('Page 205');
  expect(
    readAttributes('Page 205', ['aria-current', 'aria-level', 'aria-posinset', 'aria-setsize']),
  ).toEqual(['true', '2', '205', '205']);
  expect(getItem('Page 201').getAttribute('aria-posinset')).toBe('201');
  expect(getItem('Page 2').getAttribute('aria-expanded')).toBe('true');
  ['Page 1', 'Page 2', 'Page 204'].forEach((title) => {
    expect(getItem(title).hasAttribute('aria-current')).toBe(false);
  });
  const keys = queryClient
    .getQueryCache()
    .getAll()
    .map((query) => query.queryKey);
  expect(keys).toHaveLength(2);
  expect(keys).toEqual(
    expect.arrayContaining([
      ['pagetree', 'root'],
      ['pagetree', 'children', 2],
    ]),
  );
});

test('a row click calls onAction with the item, opens a closed branch and never closes it', async () => {
  const root = answerBranch();
  const onAction = vi.fn();
  const onSelectionChange = vi.fn();
  renderTree({ onAction, onSelectionChange });
  await findItem('Page 1');

  fireEvent.click(getItem('Page 1'));
  expect(onAction).toHaveBeenCalledTimes(1);
  expect(onAction.mock.calls[0]).toEqual([root.items[0]]);
  expect(readRequests()).toEqual([rootRequest()]);

  fireEvent.click(getItem('Page 2'));
  expect(onAction).toHaveBeenCalledTimes(2);
  expect(onAction.mock.calls[1]).toEqual([root.items[1]]);
  expect((await findItem('Page 21')).getAttribute('aria-level')).toBe('2');
  expect(getItem('Page 2').getAttribute('aria-expanded')).toBe('true');

  fireEvent.click(getItem('Page 2'));
  expect(onAction).toHaveBeenCalledTimes(3);
  expect(onAction.mock.calls[2]).toEqual([root.items[1]]);
  expect(getItem('Page 2').getAttribute('aria-expanded')).toBe('true');
  expect(getItem('Page 21')).toBeTruthy();

  expect(onSelectionChange).not.toHaveBeenCalled();
});

test('the expand button opens and closes a branch without calling onAction', async () => {
  answerBranch();
  const onAction = vi.fn();
  renderTree({ onAction });
  await findItem('Page 1');
  expect(within(getItem('Page 1')).queryByRole('button')).toBeNull();
  const button = getButton('Expand Page 2');
  expect(getItem('Page 2').contains(button)).toBe(true);
  expect(button.tagName).toBe('BUTTON');
  expect(button.getAttribute('tabindex')).toBe('-1');

  fireEvent.click(button);
  await findItem('Page 21');
  expect(getItem('Page 2').getAttribute('aria-expanded')).toBe('true');
  expect(getButton('Collapse Page 2')).toBeTruthy();
  expect(queryButton('Expand Page 2')).toBeNull();

  fireEvent.click(getButton('Collapse Page 2'));
  await waitFor(() => expect(queryItem('Page 21')).toBeNull());
  expect(getItem('Page 2').getAttribute('aria-expanded')).toBe('false');
  expect(getButton('Expand Page 2')).toBeTruthy();

  expect(onAction).not.toHaveBeenCalled();
});

test('"Load more" adds the next rows of its branch', async () => {
  const firstIds = Array.from({ length: 100 }, (_, index) => index + 1);
  answerRoutes([
    [rootRequest(), () => createList(firstIds, { total: 102 })],
    [rootRequest({ offset: '100' }), () => createList([101, 102], { offset: 100, total: 102 })],
  ]);
  const onAction = vi.fn();
  renderTree({ onAction });
  await findItem('Page 100');
  expect(queryItem('Page 101')).toBeNull();
  expect(screen.getAllByRole('button', { name: 'Load more' })).toHaveLength(1);

  fireEvent.click(getButton('Load more'));
  await findItem('Page 101');
  expect(getItem('Page 102')).toBeTruthy();
  expect(readAttributes('Page 101', ['aria-posinset', 'aria-setsize'])).toEqual(['101', '102']);
  expect(getItem('Page 1')).toBeTruthy();
  expect(queryButton('Load more')).toBeNull();
  expect(onAction).not.toHaveBeenCalled();
});

test('single selection gives the chosen ID and its item', async () => {
  const root = createList([1, 2], { parents: [2] });
  answerRoutes([[rootRequest(), () => root]]);
  const onAction = vi.fn();
  const onSelectionChange = vi.fn();
  renderTree({ selectionMode: 'single', selectedIds: [1], onAction, onSelectionChange });
  await findItem('Page 1');
  const expectSelection = () => {
    expect(getItem('Page 1').getAttribute('aria-selected')).toBe('true');
    expect(getItem('Page 2').getAttribute('aria-selected')).toBe('false');
  };
  expectSelection();

  fireEvent.click(getItem('Page 2'));
  expectSelection();
  expect(screen.getByRole('tree').hasAttribute('aria-multiselectable')).toBe(false);
  expect(onSelectionChange.mock.calls).toEqual([[[2], root.items[1]]]);
  expect(onAction).not.toHaveBeenCalled();
  expect(getItem('Page 2').getAttribute('aria-expanded')).toBe('false');
  expect(readRequests()).toEqual([rootRequest()]);
});

test('multiple selection adds an ID at the end or removes it, and keeps the order', async () => {
  const root = createList([1, 2, 3, 4]);
  answerRoutes([[rootRequest(), () => root]]);
  const onSelectionChange = vi.fn();
  renderTree({ selectionMode: 'multiple', selectedIds: [4, 3, 1], onSelectionChange });
  await findItem('Page 1');
  expect(screen.getByRole('tree').getAttribute('aria-multiselectable')).toBe('true');
  expect([1, 2, 3, 4].map((id) => getItem(`Page ${id}`).getAttribute('aria-selected'))).toEqual([
    'true',
    'false',
    'true',
    'true',
  ]);

  fireEvent.click(getItem('Page 2'));
  fireEvent.click(getItem('Page 3'));
  expect(onSelectionChange.mock.calls).toEqual([
    [[4, 3, 1, 2], root.items[1]],
    [[4, 1], root.items[2]],
  ]);
});

test.each(['single', 'multiple'] as const)(
  'the expand button opens a branch without choosing the item in %s selection',
  async (selectionMode) => {
    answerBranch();
    const onSelectionChange = vi.fn();
    renderTree({ selectionMode, selectedIds: [], onSelectionChange });
    await findItem('Page 1');
    fireEvent.click(getButton('Expand Page 2'));
    expect((await findItem('Page 21')).getAttribute('aria-selected')).toBe('false');
    expect(onSelectionChange).not.toHaveBeenCalled();
  },
);

const renderWithStatus = (
  status: string | null,
  props: Partial<ComponentProps<typeof Tree>> = {},
) => {
  const list = createList([1]);
  const items = list.items.map((item) => ({ ...item, meta: { ...item.meta, status } }));
  answerRoutes([[rootRequest(), () => ({ ...list, items })]]);
  return renderTree(props);
};

test.each([
  { status: 'draft', badge: 'Draft' },
  { status: 'modified', badge: 'Modified' },
  { status: 'not_localised', badge: 'Not localised' },
  { status: 'custom', badge: 'custom' },
])('an item with the status $status shows the badge $badge', async ({ status, badge }) => {
  renderWithStatus(status);
  const item = await findItem('Page 1');
  expect(within(item).getByText(badge)).toBeTruthy();
  const text = item.textContent ?? '';
  expect(text.indexOf(badge)).toBeGreaterThan(text.indexOf('Page 1'));
});

test.each([
  { name: 'published', status: 'published' },
  { name: 'empty', status: '' },
  { name: 'null', status: null },
])('an item with the $name status shows no badge', async ({ status }) => {
  renderWithStatus(status);
  const item = await findItem('Page 1');
  expect(item.textContent?.trim()).toBe('Page 1');
});

test('renderLabel replaces the label and keeps the name and the badge', async () => {
  renderWithStatus('draft', {
    renderLabel: (item) => {
      const text = `Custom ${item.ID}`;
      return <em>{text}</em>;
    },
  });
  const item = await findItem('Page 1');
  expect(within(item).getByText('Custom 1')).toBeTruthy();
  expect(within(item).getByText('Draft')).toBeTruthy();
  expect(within(item).queryByText('Page 1')).toBeNull();
});

test('an error of the root read shows in an alert', async () => {
  answerRoutes([
    [
      rootRequest(),
      () => {
        throw createError('You cannot view these pages.');
      },
    ],
  ]);
  renderTree();
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toContain('You cannot view these pages.');
  expect(screen.queryByRole('treeitem', { name: /^Page/ })).toBeNull();
});

test('an error of a branch shows above the rows, and the rows stay', async () => {
  answerRoutes([
    [rootRequest(), () => createList([1, 2], { parents: [2] })],
    [
      childrenRequest(2),
      () => {
        throw createError('The branch failed.');
      },
    ],
  ]);
  renderTree();
  await findItem('Page 1');
  expect(screen.queryByRole('alert')).toBeNull();

  fireEvent.click(getButton('Expand Page 2'));
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toContain('The branch failed.');
  expect(getItem('Page 2')).toBeTruthy();
  expect(
    alert.compareDocumentPosition(getItem('Page 1')) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

test('no row is draggable without onMove', async () => {
  answerBranch();
  const { container } = renderTree();
  await findItem('Page 1');
  fireEvent.click(getButton('Expand Page 2'));
  await findItem('Page 21');
  expect(getItem('Page 1')).toBeTruthy();
  expect(getItem('Page 2')).toBeTruthy();
  expect(container.querySelectorAll('[draggable="true"]')).toHaveLength(0);
});

test('the active item is scrolled into view once', async () => {
  const ids = Array.from({ length: 100 }, (_, index) => index + 1);
  answerRoutes([
    [rootRequest({ at: '90' }), () => createList(ids, { parents: [1] })],
    [childrenRequest(1), () => createList([1001])],
  ]);
  // A viewport of a few rows and a scrollTo, which jsdom lacks
  const scrolled: HTMLElement[] = [];
  mockSize(320);
  mockProperty('scrollHeight', { get: () => 3200 });
  mockProperty('scrollTo', {
    writable: true,
    value(this: HTMLElement, { top }: ScrollToOptions) {
      scrolled.push(this);
      this.scrollTop = top ?? 0;
      this.dispatchEvent(new Event('scroll'));
    },
  });
  const { rerender } = renderTree({ activeId: 90, ancestors: [] });
  expect((await findItem('Page 90')).getAttribute('aria-current')).toBe('true');

  const [scroller] = scrolled;
  scroller.scrollTop = 0;
  fireEvent.scroll(scroller);
  await findItem('Page 1');
  await waitFor(() => expect(queryItem('Page 90')).toBeNull());

  fireEvent.click(getButton('Expand Page 1'));
  await findItem('Page 1001');
  expect(queryItem('Page 90')).toBeNull();

  rerender(<Tree listUrl={LIST_URL} label="Pages" activeId={95} ancestors={[]} />);
  expect((await findItem('Page 95')).getAttribute('aria-current')).toBe('true');
});
