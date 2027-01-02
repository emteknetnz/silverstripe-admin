import type { ApiRecord } from '../../contract/types';
import { ApiError } from '../api/api';
import { uploadFile } from '../api/uploadFile';
import { _t } from '../i18n';

export type UploadItem = {
  key: string;
  name: string;
  /** Where the file is posted to */
  address: string;
  status: 'waiting' | 'uploading' | 'failed';
  message: string;
};

export type UploadedFile = {
  id: number;
  title: string;
  address: string;
  meta: ApiRecord['meta'];
};

const MAX_RUNNING = 3;

export const createUploadQueue = () => {
  let items: readonly UploadItem[] = [];
  let count = 0;
  let running = 0;
  let uploaded: UploadedFile | null = null;
  let onDone = () => {};
  const files = new Map<string, File>();
  const controllers = new Map<string, AbortController>();
  const listeners = new Set<() => void>();
  const fileListeners = new Set<(file: UploadedFile) => void>();
  const endListeners = new Set<(last: UploadedFile | null) => void>();

  const setItems = (next: readonly UploadItem[]) => {
    items = next;
    listeners.forEach((listener) => listener());
  };
  const change = (key: string, changes: Partial<UploadItem>) =>
    setItems(items.map((item) => (item.key === key ? { ...item, ...changes } : item)));
  const drop = (key: string) => {
    files.delete(key);
    setItems(items.filter((item) => item.key !== key));
  };
  const createItem = (name: string, address: string): UploadItem => {
    count += 1;
    return { key: `upload-${count}`, name, address, status: 'waiting', message: '' };
  };

  const send = async ({ key, address }: UploadItem, file: File) => {
    const controller = new AbortController();
    controllers.set(key, controller);
    try {
      const record = await uploadFile<ApiRecord>(address, file, { signal: controller.signal });
      if (!controller.signal.aborted) {
        drop(key);
        if (record) {
          const stored = {
            id: record.ID,
            title: record.meta.title ?? '',
            address,
            meta: record.meta,
          };
          uploaded = stored;
          fileListeners.forEach((listener) => listener(stored));
        }
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        change(key, {
          status: 'failed',
          message:
            error instanceof ApiError
              ? error.message
              : _t('Admin.UPLOAD_FAILED_FILE', 'Failed to upload file'),
        });
      }
    } finally {
      controllers.delete(key);
      running -= 1;
      pump();
      if (running === 0) {
        const last = uploaded;
        uploaded = null;
        onDone();
        endListeners.forEach((listener) => listener(last));
      }
    }
  };

  const pump = () => {
    while (running < MAX_RUNNING) {
      const next = items.find((item) => item.status === 'waiting');
      const file = next && files.get(next.key);
      if (!next || !file) {
        return;
      }
      running += 1;
      change(next.key, { status: 'uploading' });
      void send(next, file);
    }
  };

  return {
    getItems: () => items,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    /** Calls `listener` for each file as soon as it is stored */
    subscribeToFile: (listener: (file: UploadedFile) => void) => {
      fileListeners.add(listener);
      return () => {
        fileListeners.delete(listener);
      };
    },
    /** Calls `listener` each time the last running upload has ended */
    subscribeToEnd: (listener: (last: UploadedFile | null) => void) => {
      endListeners.add(listener);
      return () => {
        endListeners.delete(listener);
      };
    },
    /** `done` is kept apart from the listeners, because it must run with nothing on the screen */
    add: (chosen: readonly File[], address: string, done: () => void = () => {}) => {
      onDone = done;
      const added = chosen.map((file) => {
        const item = createItem(file.name, address);
        files.set(item.key, file);
        return item;
      });
      setItems([...items, ...added]);
      pump();
    },
    refuse: (name: string, address: string, message: string) =>
      setItems([...items, { ...createItem(name, address), status: 'failed', message }]),
    cancel: (key: string) => {
      controllers.get(key)?.abort();
      drop(key);
    },
    remove: drop,
  };
};

export type UploadQueue = ReturnType<typeof createUploadQueue>;
