import { useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { PagedList } from '../../../../contract/types';
import ApiTreePicker from '../../../../fields/ApiTreePicker';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { renderField } from '../../../../fields/tests/pickerHarness';
import type { FieldProps } from '../../../../fields/types';
import { ApiError } from '../../../../lib/api/api';
import { Tree } from '../Tree';
import {
  answerRoutes,
  childrenRequest,
  createDeferred,
  createList,
  findItem,
  LIST_URL,
  mockSize,
  readInvalidPagingErrors,
  readRequests,
  renderTree,
  renderWithQueryClient,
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

const FOLDERS = { ClassName: 'SilverStripe\\Assets\\Folder' };
const IMAGES = { ClassName: 'SilverStripe\\Assets\\Image' };
const foldersQuery = { 'filter[ClassName]': FOLDERS.ClassName };
const imagesQuery = { 'filter[ClassName]': IMAGES.ClassName };

const queryItem = (title: string) => screen.queryByRole('treeitem', { name: title });
const clickButton = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

/** Pages 1 and 2, where page 2 has the child 21 */
const answerFolders = () =>
  answerRoutes([
    [rootRequest(foldersQuery), () => createList([1, 2], { parents: [2] })],
    [childrenRequest(2, foldersQuery), () => createList([21])],
  ]);

const openFolders = async () => {
  answerFolders();
  const view = renderTree({ filter: FOLDERS });
  await findItem('Page 1');
  clickButton('Expand Page 2');
  await findItem('Page 21');
  return view;
};

test('Tree sends its filter with the read of the root and of a branch', async () => {
  await openFolders();
  expect(readRequests()).toEqual([rootRequest(foldersQuery), childrenRequest(2, foldersQuery)]);
});

test('Tree sends every key of its filter, encoded', async () => {
  const query = { ...foldersQuery, 'filter[Title]': 'Terms & a=b' };
  answerRoutes([[rootRequest(query), () => createList([1])]]);
  renderTree({ filter: { ClassName: FOLDERS.ClassName, Title: 'Terms & a=b' } });
  await findItem('Page 1');
  expect(readRequests()).toEqual([rootRequest(query)]);
});

test('Tree sends its filter with the read of the next page of a branch', async () => {
  const nextPage = childrenRequest(1, { ...foldersQuery, offset: '1' });
  answerRoutes([
    [rootRequest(foldersQuery), () => createList([1], { parents: [1] })],
    [childrenRequest(1, foldersQuery), () => createList([11], { total: 2 })],
    [nextPage, () => createList([12], { offset: 1 })],
  ]);
  renderTree({ filter: FOLDERS });
  await findItem('Page 1');
  clickButton('Expand Page 1');
  await findItem('Page 11');
  clickButton('Load more');
  await findItem('Page 12');
  expect(readRequests().at(-1)).toEqual(nextPage);
  expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
});

test('Tree keeps its filter when it opens to the active item after a gap in the chain', async () => {
  const atRoot = rootRequest({ ...foldersQuery, at: '2' });
  const atBranch = childrenRequest(2, { ...foldersQuery, at: '21' });
  answerRoutes([
    [
      atRoot,
      () => {
        throw new ApiError(400, readInvalidPagingErrors());
      },
    ],
    [rootRequest(foldersQuery), () => createList([2], { parents: [2] })],
    [atBranch, () => createList([21])],
  ]);
  renderTree({ filter: FOLDERS, activeId: 21, ancestors: [2] });
  await findItem('Page 21');
  const requests = readRequests();
  expect(requests).toHaveLength(3);
  expect(requests).toEqual(expect.arrayContaining([atRoot, rootRequest(foldersQuery), atBranch]));
});

test('Tree reads the filtered root and branch again when its prefix is invalidated', async () => {
  const { queryClient } = await openFolders();
  answerRoutes([
    [rootRequest(foldersQuery), () => createList([1, 2, 3], { parents: [2] })],
    [childrenRequest(2, foldersQuery), () => createList([21, 22])],
  ]);
  await act(() => queryClient.invalidateQueries({ queryKey: ['tree', LIST_URL] }));
  await findItem('Page 3');
  await findItem('Page 22');
  const requests = readRequests();
  expect(requests).toHaveLength(2);
  expect(requests).toEqual(
    expect.arrayContaining([rootRequest(foldersQuery), childrenRequest(2, foldersQuery)]),
  );
});

test('Tree reads the root and the open branch again when its filter changes', async () => {
  const view = await openFolders();
  answerRoutes([
    [rootRequest(imagesQuery), () => createList([2, 3], { parents: [2] })],
    [childrenRequest(2, imagesQuery), () => createList([22])],
  ]);
  view.rerender(<Tree listUrl={LIST_URL} label="Pages" filter={IMAGES} />);
  await findItem('Page 3');
  await findItem('Page 22');
  expect(queryItem('Page 1')).toBeNull();
  expect(queryItem('Page 21')).toBeNull();
  const requests = readRequests();
  expect(requests).toHaveLength(2);
  expect(requests).toEqual(
    expect.arrayContaining([rootRequest(imagesQuery), childrenRequest(2, imagesQuery)]),
  );
  view.rerender(<Tree listUrl={LIST_URL} label="Pages" filter={{ ...IMAGES }} />);
  await act(async () => {});
  expect(readRequests()).toHaveLength(2);
});

test('Tree does not show a late answer to its old filter', async () => {
  const late = createDeferred<PagedList>();
  answerRoutes([
    [rootRequest(foldersQuery), () => late.promise],
    [rootRequest(imagesQuery), () => createList([5])],
  ]);
  const view = renderTree({ filter: FOLDERS });
  await waitFor(() => expect(readRequests()).toHaveLength(1));
  view.rerender(<Tree listUrl={LIST_URL} label="Pages" filter={IMAGES} />);
  await findItem('Page 5');
  await act(() => Promise.resolve(late.resolve(createList([1]))));
  expect(queryItem('Page 5')).not.toBeNull();
  expect(queryItem('Page 1')).toBeNull();
});

test('Trees over one list with other filters share no branch', async () => {
  answerRoutes([
    [rootRequest(foldersQuery), () => createList([1], { parents: [1] })],
    [rootRequest(imagesQuery), () => createList([1], { parents: [1] })],
    [rootRequest(), () => createList([3])],
    [childrenRequest(1, foldersQuery), () => createList([11])],
    [childrenRequest(1, imagesQuery), () => createList([12])],
  ]);
  renderWithQueryClient(
    <>
      <Tree listUrl={LIST_URL} label="Folders" filter={FOLDERS} />
      <Tree listUrl={LIST_URL} label="Images" filter={IMAGES} />
      <Tree listUrl={LIST_URL} label="All" />
    </>,
  );
  const inTree = (name: string) => within(screen.getByRole('tree', { name }));
  const readTitles = (name: string) =>
    inTree(name)
      .getAllByRole('treeitem')
      .map((item) => item.getAttribute('aria-label') ?? item.textContent);
  const expandFirst = async (name: string, child: string) => {
    await inTree(name).findByRole('treeitem', { name: 'Page 1' });
    fireEvent.click(inTree(name).getByRole('button', { name: 'Expand Page 1' }));
    await inTree(name).findByRole('treeitem', { name: child });
  };
  await inTree('All').findByRole('treeitem', { name: 'Page 3' });
  await expandFirst('Folders', 'Page 11');
  await expandFirst('Images', 'Page 12');
  expect(readTitles('Folders')).toHaveLength(2);
  expect(inTree('Folders').queryByRole('treeitem', { name: 'Page 12' })).toBeNull();
  expect(readTitles('Images')).toHaveLength(2);
  expect(inTree('Images').queryByRole('treeitem', { name: 'Page 11' })).toBeNull();
  expect(readTitles('All')).toHaveLength(1);
  expect(readRequests()).toHaveLength(5);
  expect(readRequests()).toContainEqual(rootRequest());
});

test('ApiTreePicker passes the filter of its schema on to the tree', async () => {
  answerRoutes([[rootRequest(foldersQuery), () => createList([1])]]);
  const { field } = getFixtureField('LinkedID', 'form-schema.pages-tree-pickers');
  const { picker } = field.data;
  if (picker?.kind !== 'tree') {
    throw new Error(`The field ${field.name} has no tree picker`);
  }
  const clients: QueryClient[] = [];
  const CapturingPicker = (props: FieldProps) => {
    clients.push(useQueryClient());
    return <ApiTreePicker {...props} />;
  };
  renderField(
    CapturingPicker,
    { ...field, data: { ...field.data, picker: { ...picker, filter: FOLDERS } } },
    { value: 1 },
  );
  clickButton('Choose: Linked page');
  await findItem('Page 1');
  expect(readRequests()).toEqual([rootRequest(foldersQuery)]);
  const prefixes = clients[0]
    .getQueryCache()
    .getAll()
    .map((query) => query.queryKey.slice(0, 2));
  expect(prefixes).toEqual([['treepicker', LIST_URL]]);
});
