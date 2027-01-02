/* eslint-disable jsx-a11y/control-has-associated-label -- FormFieldHolder labels the file input through its id */
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ChangeEvent } from 'react';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { openModal } from '../containers/AdminShell/services';
import { callApi } from '../lib/api/api';
import { useSubmitHold } from '../lib/form/hooks';
import { _t, inject } from '../lib/i18n';
import { resolveComponent } from '../lib/modules/resolveComponent';
import { isSabotaged } from '../lib/sabotage';
import UploadLines from '../lib/upload/UploadLines';
import { createUploadQueue, type UploadedFile } from '../lib/upload/uploadQueue';
import { readIds } from './selectSupport';
import type { FieldProps } from './types';
import {
  ChooserDialog,
  readPicker,
  readSelectedTitle,
  readUploadAddress,
  toUploadedFile,
  type ChooserDialogProps,
} from './uploadPickerSupport';
import './ApiUploadPicker.css';

type Settler = { resolve: () => void; reject: () => void };

/** What gets the focus after "Remove": the "Remove" of a file, else the other controls */
type FocusTarget = { fileId: number | undefined };

/** A picker of kind `upload` with `multiple`: a list of files, which uploads and the dialog add to */
const ManyFilesPicker = ({
  id,
  name,
  title: fieldTitle,
  data,
  value,
  onChange,
  onBlur,
  message,
  readOnly,
  disabled,
  describedBy,
}: FieldProps) => {
  const picker = readPicker(data);
  const list = picker?.list ?? '';
  const maxFiles = picker?.maxFiles ?? null;
  const canUpload = picker?.canUpload !== false;
  const Chooser = picker?.chooser === undefined ? null : resolveComponent(picker.chooser);
  const ids = readIds(value, true);
  const isLocked = readOnly || disabled;
  const isFull = !isLocked && maxFiles !== null && ids.length >= maxFiles;
  const hasInput = !isLocked && canUpload && !isFull;
  const hasChooseButton = !isLocked && Chooser !== null && !isFull;
  const hasError = message !== null && message !== '';

  const queryClient = useQueryClient();
  const hold = useSubmitHold();
  const [queue] = useState(createUploadQueue);
  const items = useSyncExternalStore(queue.subscribe, queue.getItems);
  // The number of files the field still took when it last refused some, null when it refused none
  const [refusedRoom, setRefusedRoom] = useState<number | null>(null);
  // The titles that the dialog gave, which show until and without a read of the record
  const [chosenTitles, setChosenTitles] = useState<Record<number, string>>({});
  const pickerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const chooseRef = useRef<HTMLButtonElement>(null);
  const removeRefs = useRef(new Map<number, HTMLButtonElement>());
  const settlers = useRef(new Map<string, Settler>());
  const focusTarget = useRef<FocusTarget | null>(null);
  // The focused control of the field, which the render of an upload can take away
  const heldFocus = useRef<Element | null>(null);
  const begunIds = useRef<number[]>([]);
  // Two uploads can end with no render between them, so an added ID also changes this
  const latest = useRef({ ids, onChange });
  useLayoutEffect(() => {
    latest.current = { ids, onChange };
  });

  const files = useQueries({
    queries: ids.map((fileId) => ({
      queryKey: ['file', list, fileId],
      queryFn: async () => toUploadedFile(await callApi<unknown>('GET', `${list}/${fileId}`)),
      staleTime: Infinity,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      retry: false,
    })),
  });

  const change = (next: number[]) => {
    latest.current.ids = next;
    latest.current.onChange(next);
  };

  /** How many files the field still takes, where an upload that runs or waits counts as a file */
  const readRoom = (): number => {
    if (maxFiles === null) {
      return Infinity;
    }
    const running = queue.getItems().filter((item) => item.status !== 'failed').length;
    return Math.max(0, maxFiles - latest.current.ids.length - running);
  };

  // Call before a change, while the control that it can take away is still there
  const holdFocus = () => {
    const active = document.activeElement;
    heldFocus.current = pickerRef.current?.contains(active) ? active : null;
  };

  const addIds = (base: number[], added: number[]) => {
    holdFocus();
    change([...base, ...added.filter((fileId) => !base.includes(fileId))]);
  };

  const handleStored = (file: UploadedFile) => {
    const facts = toUploadedFile({ ID: file.id, Title: file.title, meta: file.meta });
    queryClient.setQueryData(['file', list, file.id], facts);
    let base = latest.current.ids;
    // Jig sabotage switch, removed before the pull requests (see Sabotage)
    if (isSabotaged('many-files-stale')) {
      base = begunIds.current;
    }
    addIds(base, [file.id]);
  };

  const stored = useRef(handleStored);
  useLayoutEffect(() => {
    stored.current = handleStored;
  });

  useEffect(() => {
    const pending = settlers.current;
    const unsubscribeFile = queue.subscribeToFile((file) => stored.current(file));
    // A line that goes was stored or cancelled, and one that stays as failed was refused
    const unsubscribeLines = queue.subscribe(() => {
      holdFocus();
      pending.forEach((settler, key) => {
        const item = queue.getItems().find((entry) => entry.key === key);
        if (!item) {
          settler.resolve();
          pending.delete(key);
        } else if (item.status === 'failed') {
          settler.reject();
          pending.delete(key);
        }
      });
    });
    return () => {
      unsubscribeFile();
      unsubscribeLines();
      pending.forEach((settler) => settler.resolve());
      pending.clear();
      queue.getItems().forEach((item) => queue.cancel(item.key));
    };
  }, [queue]);

  // A control that gets the focus can be one that only this render shows
  useLayoutEffect(() => {
    const target = focusTarget.current;
    const held = heldFocus.current;
    const isFocusLost = !!held && !held.isConnected && document.activeElement === document.body;
    if (!target && !isFocusLost) {
      return;
    }
    focusTarget.current = null;
    const first = ids[0] === undefined ? undefined : removeRefs.current.get(ids[0]);
    const next = target?.fileId === undefined ? undefined : removeRefs.current.get(target.fileId);
    const control = next ?? inputRef.current ?? chooseRef.current ?? first;
    control?.focus();
    // A line can go one render before the value fills the field and takes this control too
    heldFocus.current = control ?? null;
  });

  const upload = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const chosen = Array.from(input.files ?? []);
    input.value = '';
    if (chosen.length === 0) {
      return;
    }
    const room = readRoom();
    if (chosen.length > room) {
      setRefusedRoom(room);
      return;
    }
    setRefusedRoom(null);
    // Jig sabotage switch, removed before the pull requests (see Sabotage)
    if (isSabotaged('many-files-stale')) {
      begunIds.current = latest.current.ids;
    }
    queue.add(chosen, readUploadAddress(data));
    queue
      .getItems()
      .slice(-chosen.length)
      .forEach((item) => {
        const work = new Promise<void>((resolve, reject) => {
          settlers.current.set(item.key, { resolve, reject });
        });
        void hold(work).catch(() => {});
      });
  };

  const choose = (chosen: { ID: number; Title: string }[]) => {
    const added = chosen.filter((file) => !latest.current.ids.includes(file.ID));
    const room = readRoom();
    if (added.length > room) {
      setRefusedRoom(room);
      return;
    }
    setRefusedRoom(null);
    setChosenTitles((titles) => ({
      ...titles,
      ...Object.fromEntries(added.map((file) => [file.ID, file.Title])),
    }));
    addIds(
      latest.current.ids,
      added.map((file) => file.ID),
    );
  };

  const openChooser = async () => {
    if (!Chooser) {
      return;
    }
    const room = readRoom();
    const props: ChooserDialogProps = {
      component: Chooser,
      folderId: picker?.folder ?? 0,
      isMultiple: true,
      extensions: picker?.extensions ?? [],
      maxFiles: maxFiles === null ? null : room,
      chosenIds: latest.current.ids,
      onChoose: choose,
    };
    const label = _t('Admin.UPLOAD_CHOOSE_EXISTING', 'Choose existing');
    await openModal(ChooserDialog, props, { title: label, size: 'xl' });
    const [first] = latest.current.ids;
    // A full field has no button to go back to
    if (maxFiles !== null && latest.current.ids.length >= maxFiles && first !== undefined) {
      removeRefs.current.get(first)?.focus();
    } else {
      chooseRef.current?.focus();
    }
    onBlur();
  };

  const remove = (fileId: number) => {
    const index = latest.current.ids.indexOf(fileId);
    const next = latest.current.ids.filter((entry) => entry !== fileId);
    focusTarget.current = { fileId: next[index] };
    setRefusedRoom(null);
    change(next);
  };

  return (
    <div className="upload-picker" ref={pickerRef}>
      {ids.length > 0 && (
        <ul className="upload-picker__files">
          {ids.map((fileId, index) => {
            const file = files[index]?.data;
            const title =
              file?.Title ||
              chosenTitles[fileId] ||
              readSelectedTitle(data, fileId) ||
              inject(_t('Admin.UPLOAD_FILE_UNKNOWN', 'File {id}'), { id: fileId });
            // With no input and no button, the first "Remove" is the control of the field
            const isControl = index === 0 && !hasInput && !hasChooseButton;
            return (
              <li key={fileId} className="upload-picker__file">
                {file?.thumbnail && (
                  <img className="upload-picker__thumbnail" src={file.thumbnail} alt={title} />
                )}
                <span>{title}</span>
                {!isLocked && (
                  // eslint-disable-next-line jsx-a11y/role-supports-aria-props -- a refused save finds the control by it
                  <button
                    type="button"
                    ref={(node) => {
                      if (node) {
                        removeRefs.current.set(fileId, node);
                      } else {
                        removeRefs.current.delete(fileId);
                      }
                    }}
                    className="btn btn-secondary"
                    aria-label={inject(_t('Admin.UPLOAD_REMOVE_FILE', 'Remove: {title}'), {
                      title,
                    })}
                    aria-describedby={isControl ? describedBy : undefined}
                    aria-invalid={isControl ? hasError : undefined}
                    onClick={() => remove(fileId)}
                  >
                    {_t('Admin.UPLOAD_REMOVE', 'Remove')}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {hasInput && (
        <input
          type="file"
          multiple
          ref={inputRef}
          id={id}
          aria-describedby={describedBy}
          aria-invalid={hasError}
          onChange={upload}
          onBlur={() => onBlur()}
        />
      )}
      {!isLocked && <UploadLines uploads={{ items, cancel: queue.cancel, remove: queue.remove }} />}
      <div role="status">
        {isFull &&
          inject(_t('Admin.UPLOAD_FULL', 'This field takes no more than {count} file(s).'), {
            count: maxFiles,
          })}
      </div>
      {hasChooseButton && (
        // With no file input this button is the control of the field, which a refused save focuses
        <button
          type="button"
          ref={chooseRef}
          id={canUpload ? undefined : id}
          className="btn btn-secondary"
          aria-label={inject(_t('Admin.UPLOAD_CHOOSE_EXISTING_FIELD', 'Choose existing: {title}'), {
            title: typeof fieldTitle === 'string' ? fieldTitle : name,
          })}
          aria-describedby={canUpload ? undefined : describedBy}
          aria-invalid={canUpload ? undefined : hasError}
          onClick={() => void openChooser()}
        >
          {_t('Admin.UPLOAD_CHOOSE_EXISTING', 'Choose existing')}
        </button>
      )}
      {refusedRoom !== null && !isLocked && (
        <p className="upload-picker__error" role="alert">
          {inject(_t('Admin.UPLOAD_TOO_MANY', 'You can choose {count} more file(s).'), {
            count: refusedRoom,
          })}
        </p>
      )}
    </div>
  );
};

export default ManyFilesPicker;
