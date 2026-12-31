import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Select from 'react-select';
import type { PagedList } from '../contract/types';
import { ApiError, callApi } from '../lib/api/api';
import { useSubmitHold } from '../lib/form/hooks';
import { _t, inject } from '../lib/i18n';
import {
  SELECT_CLASS_PREFIX,
  isPickerOption,
  keepInputStyles,
  readIds,
  useDescribedInput,
} from './selectSupport';
import type { PickerOption } from './selectSupport';
import type { FieldProps } from './types';

type ListPickerProps = FieldProps & { multiple: boolean };

type Picker = {
  list: string;
  context: Record<string, string>;
  selected: PickerOption[];
  create: boolean;
};

const CANDIDATE_LIMIT = 20;
const SEARCH_PAUSE_MS = 300;
const CREATE_ID = -1;

const readPicker = (data: FieldProps['data']): Picker => {
  const { picker } = data;
  const list = picker !== undefined && 'context' in picker ? picker : undefined;
  return {
    list: picker?.list ?? '',
    context: Object.fromEntries(
      Object.entries(list?.context ?? {}).map(([key, item]) => [key, String(item)]),
    ),
    selected: picker?.selected ?? [],
    create: list?.create === true,
  };
};

const createListUrl = (picker: Picker, q: string): string => {
  const params = new URLSearchParams({ q, limit: String(CANDIDATE_LIMIT) });
  Object.entries(picker.context).forEach(([key, item]) => params.set(`context[${key}]`, item));
  return `${picker.list}${picker.list.includes('?') ? '&' : '?'}${params.toString()}`;
};

const singleOption = (change: unknown): PickerOption | undefined =>
  isPickerOption(change) ? change : undefined;

/** The client of a picker of kind `list`: candidates are read when the menu opens, and again as the user types */
export const ListPicker = ({
  id,
  value,
  data,
  multiple,
  onChange,
  onBlur,
  message,
  readOnly,
  disabled,
  describedBy,
}: ListPickerProps) => {
  const picker = readPicker(data);
  const Input = useDescribedInput<PickerOption, boolean>(describedBy);
  // Only the choices made here: `selected` changes when the schema is read again
  const [picked, setPicked] = useState<PickerOption[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [text, setText] = useState('');
  const [searched, setSearched] = useState('');
  const [createError, setCreateError] = useState('');
  const hold = useSubmitHold();
  const isLocked = readOnly || disabled;
  const typed = text.trim();

  useEffect(() => {
    const timer = setTimeout(() => setSearched(typed), SEARCH_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [typed]);

  const candidates = useQuery({
    queryKey: ['list', picker.list, 'picker', picker.context, searched],
    queryFn: async () => {
      const answer = await callApi<PagedList>('GET', createListUrl(picker, searched));
      return (answer?.items ?? []).flatMap((item) =>
        isPickerOption(item) ? [{ ID: item.ID, Title: item.Title }] : [],
      );
    },
    enabled: isOpen && !isLocked,
    placeholderData: keepPreviousData,
    retry: false,
  });

  const choose = (option: PickerOption) =>
    setPicked((previous) => [...previous.filter((item) => item.ID !== option.ID), option]);

  const ids = readIds(value, multiple);
  const chosen = ids.flatMap((chosenId) => {
    const option = [...picker.selected, ...picked].find((item) => item.ID === chosenId);
    return option ? [option] : [];
  });

  const options: PickerOption[] = [...(candidates.data ?? [])];
  const isSettled = !candidates.isFetching && !candidates.isError && searched === typed;
  const isNewTitle = !options.some((option) => option.Title === typed);
  if (picker.create && typed !== '' && isSettled && isNewTitle) {
    options.push({
      ID: CREATE_ID,
      Title: typed,
      text: inject(_t('Admin.PICKER_CREATE', 'Create "{title}"'), { title: typed }),
    });
  }

  const send = (next: number[]) => onChange(multiple ? next : (next[0] ?? 0));

  // A create answers after later renders, so it reads the value of now
  const latest = useRef({ ids, send });
  useLayoutEffect(() => {
    latest.current = { ids, send };
  });

  const create = async (title: string) => {
    try {
      const body = { Title: title };
      const created = await hold(callApi<PickerOption>('POST', picker.list, { body }));
      if (isPickerOption(created)) {
        choose(created);
        latest.current.send(multiple ? [...latest.current.ids, created.ID] : [created.ID]);
      }
    } catch (error) {
      const message = error instanceof ApiError ? error.errors[0]?.value : undefined;
      setCreateError(
        message || _t('Admin.PICKER_CREATE_FAILED', 'The record could not be created'),
      );
    }
  };

  const emptyMessage = candidates.isError
    ? _t('Admin.PICKER_LOAD_FAILED', 'The options could not be loaded')
    : _t('Admin.PICKER_NO_OPTIONS', 'No options');

  return (
    <>
      <Select<PickerOption, boolean>
        unstyled
        isMulti={multiple}
        className={SELECT_CLASS_PREFIX}
        classNamePrefix={SELECT_CLASS_PREFIX}
        classNames={{
          noOptionsMessage: () => `${SELECT_CLASS_PREFIX}__menu-notice`,
          loadingMessage: () => `${SELECT_CLASS_PREFIX}__menu-notice`,
          multiValueLabel: () => `${SELECT_CLASS_PREFIX}__chip-label`,
          multiValueRemove: () => `${SELECT_CLASS_PREFIX}__chip-remove`,
        }}
        inputId={id}
        options={options}
        value={multiple ? chosen : (chosen[0] ?? null)}
        getOptionValue={(option) => String(option.ID)}
        getOptionLabel={(option) => option.text ?? option.Title}
        filterOption={null}
        isClearable
        isDisabled={isLocked}
        isLoading={candidates.isFetching}
        blurInputOnSelect={false}
        aria-invalid={message !== null || createError !== ''}
        placeholder={_t('Admin.PICKER_PLACEHOLDER', 'Select...')}
        noOptionsMessage={() => emptyMessage}
        components={{ Input }}
        styles={keepInputStyles}
        inputValue={text}
        onInputChange={(next) => setText(next)}
        onMenuOpen={() => setIsOpen(true)}
        onMenuClose={() => setIsOpen(false)}
        onChange={(change, meta) => {
          if (isLocked) {
            return;
          }
          setCreateError('');
          // react-select leaves meta.option out when a single select chooses
          const option =
            meta.action === 'select-option' ? (meta.option ?? singleOption(change)) : null;
          if (option) {
            if (option.ID === CREATE_ID) {
              void create(option.Title);
              return;
            }
            choose(option);
            send(multiple ? [...ids, option.ID] : [option.ID]);
          } else if (meta.action === 'remove-value' || meta.action === 'pop-value') {
            send(ids.filter((chosenId) => chosenId !== meta.removedValue.ID));
          } else if (meta.action === 'clear') {
            send([]);
          }
        }}
        onBlur={() => onBlur()}
      />
      {createError !== '' && (
        <div className="invalid-feedback d-block" role="alert">
          {createError}
        </div>
      )}
    </>
  );
};
