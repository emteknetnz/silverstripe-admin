import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { ApiRecord } from '../../../../contract/types';
import { RECORD } from '../../tests/recordFixtures';
import { useFollowRecord } from '../useFollowRecord';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

type Props = Parameters<typeof useFollowRecord>[0];

const withStatus = (status: ApiRecord['meta']['status']): ApiRecord => ({
  ...RECORD,
  meta: { ...RECORD.meta, status },
});

const PUBLISHED = withStatus('published');
const CHANGED = withStatus('modified');

const makeTools = () => ({
  save: vi.fn(() => Promise.resolve(true)),
  refreshRecord: vi.fn(() => Promise.resolve()),
  reload: vi.fn(() => Promise.resolve()),
  discardChanges: vi.fn(),
  run: vi.fn(() => Promise.resolve()),
  isBusy: () => false,
});

const makeProps = (tools: Props['tools']): Props => ({
  record: PUBLISHED,
  tools,
  isBusy: false,
  latest: PUBLISHED,
  latestAt: 1,
  openedAt: 1,
  readFacts: ({ meta }: ApiRecord) => String(meta.status),
});

const runTimers = () => {
  act(() => {
    vi.runAllTimers();
  });
};

const renderFollow = (props: Props) => {
  const view = renderHook((next: Props) => useFollowRecord(next), { initialProps: props });
  runTimers();
  return view;
};

test('a new answer that differs makes the form read once', () => {
  const tools = makeTools();
  const base = makeProps(tools);
  const { rerender } = renderFollow(base);
  const newer = { ...base, latest: CHANGED, latestAt: 2 };
  rerender(newer);
  runTimers();
  rerender({ ...newer });
  runTimers();
  rerender({ ...newer });
  runTimers();
  expect(tools.run.mock.calls).toEqual([['follow-record', tools.refreshRecord]]);
  rerender({ ...base, record: CHANGED, latest: withStatus('draft'), latestAt: 3 });
  runTimers();
  expect(tools.run).toHaveBeenCalledTimes(2);
});

test('an answer that is there when the form opens late is followed', () => {
  const tools = makeTools();
  renderFollow({ ...makeProps(tools), latest: CHANGED, latestAt: 2 });
  expect(tools.run).toHaveBeenCalledTimes(1);
});

test.each<{ name: string; latest: ApiRecord | null | undefined; latestAt: number }>([
  {
    name: 'the same facts in another answer',
    latest: { ...PUBLISHED, Title: 'Another title', meta: { ...PUBLISHED.meta, etag: '"other"' } },
    latestAt: 2,
  },
  { name: 'the answer that was there when the form opened', latest: CHANGED, latestAt: 1 },
  { name: 'no answer yet', latest: undefined, latestAt: 2 },
  { name: 'a null answer', latest: null, latestAt: 2 },
])('$name makes the form read nothing', ({ latest, latestAt }) => {
  const tools = makeTools();
  const base = makeProps(tools);
  const { rerender } = renderFollow(base);
  rerender({ ...base, latest, latestAt });
  runTimers();
  expect(tools.run).not.toHaveBeenCalled();
});

test.each([
  { name: 'did not read the form again', after: PUBLISHED, calls: 1 },
  { name: 'read the form again', after: CHANGED, calls: 0 },
])(
  'an answer waits while busy, and the work that $name leads to $calls reads',
  ({ after, calls }) => {
    const tools = makeTools();
    const base = makeProps(tools);
    const { rerender } = renderFollow(base);
    rerender({ ...base, isBusy: true, latest: CHANGED, latestAt: 2 });
    runTimers();
    expect(tools.run).not.toHaveBeenCalled();
    rerender({ ...base, record: after, latest: CHANGED, latestAt: 2 });
    runTimers();
    expect(tools.run).toHaveBeenCalledTimes(calls);
  },
);

test('nothing is read after the unmount', () => {
  const tools = makeTools();
  const base = makeProps(tools);
  const { rerender, unmount } = renderFollow(base);
  rerender({ ...base, latest: CHANGED, latestAt: 2 });
  unmount();
  runTimers();
  expect(tools.run).not.toHaveBeenCalled();
});
