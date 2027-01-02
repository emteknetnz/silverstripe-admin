import { act } from '@testing-library/react';
import type { ComponentType } from 'react';
import { vi } from 'vitest';
import { readFixture } from '../../../contract/tests/readFixture';
import type { ApiRecord } from '../../../contract/types';
import { flush, json, urlOf } from '../../../esm/tests/shellHarness';

export const FOLDER = '/admin/api/assets/files/1/children';
export const FIELD =
  '/admin/api/assets/files?context%5Brecord%5D=admin%2Ffields-records%2F1&context%5Brelation%5D=Image';

export const A = 'a.txt';
export const B = 'b.txt';
export const C = 'c.txt';
export const D = 'd.txt';

export type Item = {
  key: string;
  name: string;
  address: string;
  status: 'waiting' | 'uploading' | 'failed';
  message: string;
};

export type Uploaded = { id: number; title: string; address: string; meta: ApiRecord['meta'] };

export type Queue = {
  add: (files: readonly File[], address: string, done?: () => void) => void;
  refuse: (name: string, address: string, message: string) => void;
  cancel: (key: string) => void;
  remove: (key: string) => void;
  getItems: () => readonly Item[];
  subscribe: (listener: () => void) => () => void;
  subscribeToFile: (listener: (file: Uploaded) => void) => () => void;
  subscribeToEnd: (listener: (last: Uploaded | null) => void) => () => void;
};

export type LinesProps = {
  uploads: { items: readonly Item[]; cancel: (key: string) => void; remove: (key: string) => void };
};

// Globs, so that a module that does not exist fails each test and not the import
const queueModules = import.meta.glob<{ createUploadQueue: () => Queue }>('../uploadQueue.ts');
const linesModules = import.meta.glob<{ default: ComponentType<LinesProps> }>('../UploadLines.tsx');

export const loadQueueModule = async () => {
  const load = queueModules['../uploadQueue.ts'];
  if (load === undefined) {
    throw new Error('uploadQueue.ts does not exist');
  }
  return load();
};

export const loadLines = async () => {
  const load = linesModules['../UploadLines.tsx'];
  if (load === undefined) {
    throw new Error('UploadLines.tsx does not exist');
  }
  return (await load()).default;
};

export const createFile = (name: string) => new File(['text'], name, { type: 'text/plain' });

export const createRecord = (id: number, title: string): ApiRecord => {
  const record = readFixture<ApiRecord>('record.files-file');
  return { ...record, ID: id, Title: title, meta: { ...record.meta, title } };
};

const RECORDS: Record<string, { id: number; title: string }> = {
  [A]: { id: 11, title: 'Title A' },
  [B]: { id: 12, title: 'Title B' },
  [C]: { id: 13, title: 'Title C' },
  [D]: { id: 14, title: 'Title D' },
};

export const recordOf = (name: string): ApiRecord =>
  createRecord(RECORDS[name].id, RECORDS[name].title);

/** What the queue gives for the file of the name once it is stored */
export const fileOf = (name: string, address: string): Uploaded => ({
  ...RECORDS[name],
  address,
  meta: recordOf(name).meta,
});

type Running = {
  address: string;
  name: string;
  signal: AbortSignal | null | undefined;
  isEnded: boolean;
  resolve: (response: Response) => void;
  reject: (error: Error) => void;
};

const readName = (body: FormData): string => {
  const file = body.get('file');
  if (!(file instanceof File)) {
    throw new Error('An upload has no file in the part "file" of its body');
  }
  return file.name;
};

/** Holds each upload until the test ends it. An abort does not end it, so an answer can come late */
export const stubUploads = () => {
  const uploads: Running[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input, init) => {
      const body = init?.body;
      if (init?.method !== 'POST' || !(body instanceof FormData)) {
        throw new Error(`The test expects uploads only, got ${urlOf(input)}`);
      }
      return new Promise<Response>((resolve, reject) => {
        uploads.push({
          address: urlOf(input),
          name: readName(body),
          signal: init.signal,
          isEnded: false,
          resolve,
          reject,
        });
      });
    }),
  );

  /** Ends the oldest upload of the name that is still open */
  const end = async (name: string, finish: (upload: Running) => void) => {
    const upload = uploads.find((sent) => sent.name === name && !sent.isEnded);
    if (upload === undefined) {
      throw new Error(`No upload of ${name} is open`);
    }
    upload.isEnded = true;
    act(() => finish(upload));
    await flush();
  };

  const respond = (name: string, response: Response) =>
    end(name, (upload) => upload.resolve(response));

  return {
    /** Every upload that was sent, in order */
    sent: () => uploads.map(({ address, name }) => ({ address, name })),
    respond,
    succeed: (name: string, record: ApiRecord = recordOf(name)) => respond(name, json(201, record)),
    refuse: (name: string, message: string) =>
      respond(
        name,
        json(422, {
          errors: [{ type: 'error', code: 'validation_failed', value: message, id: 0 }],
        }),
      ),
    disconnect: (name: string) =>
      end(name, (upload) => upload.reject(new TypeError('Failed to fetch'))),
    isAborted: (name: string) =>
      uploads.some((upload) => upload.name === name && upload.signal?.aborted === true),
  };
};

export const keyOf = (queue: Queue, name: string): string => {
  const item = queue.getItems().find((found) => found.name === name);
  if (item === undefined) {
    throw new Error(`The queue has no item ${name}`);
  }
  return item.key;
};
