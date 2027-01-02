import { afterEach, expect, test, vi } from 'vitest';
import * as library from '../../../esm/library';
import { flush } from '../../../esm/tests/shellHarness';
import {
  A,
  B,
  C,
  D,
  FIELD,
  FOLDER,
  createFile,
  fileOf,
  keyOf,
  loadLines,
  loadQueueModule,
  stubUploads,
  type Queue,
  type Uploaded,
} from './uploadHarness';

afterEach(() => {
  vi.unstubAllGlobals();
});

const setUp = async () => {
  const uploads = stubUploads();
  const { createUploadQueue } = await loadQueueModule();
  return { uploads, createUploadQueue, queue: createUploadQueue() };
};

const add = (queue: Queue, names: string[], address: string, done?: () => void) =>
  queue.add(names.map(createFile), address, done);

const readItems = (queue: Queue) =>
  queue.getItems().map(({ name, address, status, message }) => ({
    name,
    address,
    status,
    message,
  }));

test('two addresses in one queue share the limit, and each file goes to its own', async () => {
  const { uploads, queue } = await setUp();
  add(queue, [A, B], FOLDER);
  add(queue, [C, D], FIELD);
  await flush();
  const first = [
    { address: FOLDER, name: A },
    { address: FOLDER, name: B },
    { address: FIELD, name: C },
  ];
  expect(uploads.sent()).toStrictEqual(first);
  const item = (name: string, address: string, status: string) => ({
    name,
    address,
    status,
    message: '',
  });
  expect(readItems(queue)).toStrictEqual([
    item(A, FOLDER, 'uploading'),
    item(B, FOLDER, 'uploading'),
    item(C, FIELD, 'uploading'),
    item(D, FIELD, 'waiting'),
  ]);
  expect(new Set(queue.getItems().map(({ key }) => key)).size).toBe(4);

  await uploads.succeed(B);
  expect(uploads.sent()).toStrictEqual([...first, { address: FIELD, name: D }]);
  expect(readItems(queue)).toStrictEqual([
    item(A, FOLDER, 'uploading'),
    item(C, FIELD, 'uploading'),
    item(D, FIELD, 'uploading'),
  ]);
});

test('each file is given as soon as it is stored, in the order in which they end', async () => {
  const { uploads, queue } = await setUp();
  const onFile = vi.fn<(file: Uploaded) => void>();
  queue.subscribeToFile(onFile);
  add(queue, [A, B], FOLDER);
  add(queue, [C, D], FIELD);

  await uploads.succeed(C);
  expect(onFile.mock.calls).toStrictEqual([[fileOf(C, FIELD)]]);
  expect(queue.getItems().map(({ name, status }) => [name, status])).toStrictEqual([
    [A, 'uploading'],
    [B, 'uploading'],
    [D, 'uploading'],
  ]);
  await uploads.succeed(A);
  await uploads.succeed(D);
  await uploads.succeed(B);
  expect(onFile.mock.calls).toStrictEqual([
    [fileOf(C, FIELD)],
    [fileOf(A, FOLDER)],
    [fileOf(D, FIELD)],
    [fileOf(B, FOLDER)],
  ]);
  expect(queue.getItems()).toStrictEqual([]);
});

type Uploading = ReturnType<typeof stubUploads>;

test.each<{ name: string; end: (uploads: Uploading) => Promise<void>; message: string }>([
  {
    name: 'a refusal',
    end: (uploads) => uploads.refuse(B, 'Extension is not allowed'),
    message: 'Extension is not allowed',
  },
  {
    name: 'a lost connection',
    end: (uploads) => uploads.disconnect(B),
    message: 'The server could not be reached. Try again.',
  },
  {
    name: 'an answer that cannot be read',
    end: (uploads) =>
      uploads.respond(
        B,
        new Response('not json', { status: 201, headers: { 'Content-Type': 'application/json' } }),
      ),
    message: 'Failed to upload file',
  },
])('a file that failed with $name is not given, and its item says why', async (row) => {
  const { uploads, queue } = await setUp();
  const onFile = vi.fn<(file: Uploaded) => void>();
  const onEnd = vi.fn<(last: Uploaded | null) => void>();
  queue.subscribeToFile(onFile);
  queue.subscribeToEnd(onEnd);
  add(queue, [A, B, C, D], FOLDER);

  await row.end(uploads);
  expect(uploads.sent().map(({ name }) => name)).toStrictEqual([A, B, C, D]);
  expect(readItems(queue).find(({ name }) => name === B)).toStrictEqual({
    name: B,
    address: FOLDER,
    status: 'failed',
    message: row.message,
  });

  await uploads.succeed(A);
  await uploads.succeed(C);
  await uploads.succeed(D);
  expect(onFile.mock.calls).toStrictEqual([
    [fileOf(A, FOLDER)],
    [fileOf(C, FOLDER)],
    [fileOf(D, FOLDER)],
  ]);
  expect(onEnd.mock.calls).toStrictEqual([[fileOf(D, FOLDER)]]);
  expect(queue.getItems().map(({ name }) => name)).toStrictEqual([B]);
  queue.remove(keyOf(queue, B));
  expect(queue.getItems()).toStrictEqual([]);
  expect(uploads.sent()).toHaveLength(4);
});

test('a cancelled file is not given, also when its answer still comes', async () => {
  const { uploads, queue } = await setUp();
  const onFile = vi.fn<(file: Uploaded) => void>();
  const onEnd = vi.fn<(last: Uploaded | null) => void>();
  const statuses: string[] = [];
  queue.subscribe(() => statuses.push(...queue.getItems().map(({ status }) => status)));
  queue.subscribeToFile(onFile);
  queue.subscribeToEnd(onEnd);
  add(queue, [A, B, C, D], FOLDER);

  queue.cancel(keyOf(queue, D));
  queue.cancel(keyOf(queue, B));
  await flush();
  expect(uploads.isAborted(B)).toBe(true);
  expect(uploads.isAborted(A)).toBe(false);
  expect(queue.getItems().map(({ name }) => name)).toStrictEqual([A, C]);

  await uploads.succeed(A);
  await uploads.succeed(C);
  expect(onEnd).not.toHaveBeenCalled();
  await uploads.succeed(B);
  expect(uploads.sent().map(({ name }) => name)).toStrictEqual([A, B, C]);
  expect(onFile.mock.calls).toStrictEqual([[fileOf(A, FOLDER)], [fileOf(C, FOLDER)]]);
  expect(onEnd.mock.calls).toStrictEqual([[fileOf(C, FOLDER)]]);
  expect(queue.getItems()).toStrictEqual([]);
  expect(statuses).not.toContain('failed');
});

test('a listener that left gets nothing more', async () => {
  const { uploads, queue } = await setUp();
  const changes = [vi.fn<() => void>(), vi.fn<() => void>()];
  const files = [vi.fn<(file: Uploaded) => void>(), vi.fn<(file: Uploaded) => void>()];
  const ends = [vi.fn<(last: Uploaded | null) => void>(), vi.fn<(last: Uploaded | null) => void>()];
  const leaveChanges = changes.map((listener) => queue.subscribe(listener));
  const leaveFiles = files.map((listener) => queue.subscribeToFile(listener));
  const leaveEnds = ends.map((listener) => queue.subscribeToEnd(listener));
  add(queue, [A, B], FOLDER);

  await uploads.succeed(A);
  leaveChanges[0]();
  leaveFiles[0]();
  leaveEnds[0]();
  const left = changes[0].mock.calls.length;
  const stayed = changes[1].mock.calls.length;
  await uploads.succeed(B);
  expect(files[0].mock.calls).toStrictEqual([[fileOf(A, FOLDER)]]);
  expect(files[1].mock.calls).toStrictEqual([[fileOf(A, FOLDER)], [fileOf(B, FOLDER)]]);
  expect(ends[0]).not.toHaveBeenCalled();
  expect(ends[1].mock.calls).toStrictEqual([[fileOf(B, FOLDER)]]);
  expect(changes[0].mock.calls).toHaveLength(left);
  expect(changes[1].mock.calls.length).toBeGreaterThan(stayed);
});

test('refuse adds a failed line, sends nothing and makes no end', async () => {
  const { uploads, queue } = await setUp();
  const onFile = vi.fn<(file: Uploaded) => void>();
  const onEnd = vi.fn<(last: Uploaded | null) => void>();
  queue.subscribeToFile(onFile);
  queue.subscribeToEnd(onEnd);

  queue.refuse('Trip', FIELD, 'A folder cannot be uploaded');
  await flush();
  expect(queue.getItems()).toStrictEqual([
    {
      key: keyOf(queue, 'Trip'),
      name: 'Trip',
      address: FIELD,
      status: 'failed',
      message: 'A folder cannot be uploaded',
    },
  ]);
  expect(uploads.sent()).toStrictEqual([]);
  expect(onFile).not.toHaveBeenCalled();
  expect(onEnd).not.toHaveBeenCalled();

  queue.remove(keyOf(queue, 'Trip'));
  expect(queue.getItems()).toStrictEqual([]);
});

test('each end gives the file that was stored last since the end before, or null', async () => {
  const { uploads, queue } = await setUp();
  const onEnd = vi.fn<(last: Uploaded | null) => void>();
  queue.subscribeToEnd(onEnd);

  add(queue, [A], FOLDER);
  add(queue, [B], FIELD);
  await uploads.succeed(B);
  expect(onEnd).not.toHaveBeenCalled();
  await uploads.succeed(A);
  expect(onEnd.mock.calls).toStrictEqual([[fileOf(A, FOLDER)]]);

  add(queue, [C], FOLDER);
  await uploads.refuse(C, 'Extension is not allowed');
  expect(onEnd.mock.calls).toStrictEqual([[fileOf(A, FOLDER)], [null]]);

  add(queue, [D], FOLDER);
  await uploads.succeed(D);
  expect(onEnd.mock.calls).toStrictEqual([[fileOf(A, FOLDER)], [null], [fileOf(D, FOLDER)]]);
});

test('done runs once at each end, between the file and the end, and may be left out', async () => {
  const { uploads, queue, createUploadQueue } = await setUp();
  const events: string[] = [];
  queue.subscribeToFile((file) => events.push(`file ${file.title}`));
  queue.subscribeToEnd(() => events.push('end'));
  add(queue, [A, B], FOLDER, () => events.push('done'));
  await uploads.succeed(A);
  await uploads.succeed(B);
  expect(events).toStrictEqual(['file Title A', 'file Title B', 'done', 'end']);

  const bare = createUploadQueue();
  const otherDone = vi.fn<() => void>();
  add(bare, [C], FOLDER, otherDone);
  await uploads.succeed(C);
  expect(otherDone).toHaveBeenCalledTimes(1);

  const third = createUploadQueue();
  const onEnd = vi.fn<(last: Uploaded | null) => void>();
  third.subscribeToEnd(onEnd);
  add(third, [D], FOLDER);
  await uploads.succeed(D);
  expect(onEnd.mock.calls).toStrictEqual([[fileOf(D, FOLDER)]]);
});

test('the library hands out the queue and the lines, and the items are stable', async () => {
  const { uploads, queue, createUploadQueue } = await setUp();
  const lines = await loadLines();
  expect(typeof Reflect.get(library, 'createUploadQueue')).toBe('function');
  expect(Reflect.get(library, 'createUploadQueue')).toBe(createUploadQueue);
  expect(typeof Reflect.get(library, 'UploadLines')).toBe('function');
  expect(Reflect.get(library, 'UploadLines')).toBe(lines);

  add(queue, [A], FOLDER);
  queue.refuse('Trip', FOLDER, 'A folder cannot be uploaded');
  const first = queue.getItems();
  expect(queue.getItems()).toBe(first);
  queue.remove(keyOf(queue, 'Trip'));
  const second = queue.getItems();
  expect(second).not.toBe(first);
  expect(queue.getItems()).toBe(second);
  await uploads.succeed(A);
  expect(queue.getItems()).not.toBe(second);
});
