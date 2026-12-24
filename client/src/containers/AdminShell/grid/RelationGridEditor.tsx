import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { LightItem, RelationEditable } from '../../../contract/types';
import { ApiError, callApi } from '../../../lib/api/api';
import { useReportDirty } from '../../../lib/form/dirty';
import { FormStateProvider } from '../../../lib/form/FormStateProvider';
import { useField, useFormState, useFormValues } from '../../../lib/form/hooks';
import type { FormValues } from '../../../lib/form/context';
import { _t, inject } from '../../../lib/i18n';
import { toErrorMessages, toRowLabel } from './listText';
import { toCellText, type Column } from './ListTable';

/** The most rows the relation batch takes in one request (`rest-api.md`) */
const MAX_ROWS = 100;

export type CellRenderer = (item: LightItem, column: Column, index: number) => ReactNode;

type EditorProps = {
  list: string;
  columns: Column[];
  editable: RelationEditable[];
  items: LightItem[];
  children: (renderCell: CellRenderer) => ReactNode;
};

const toFieldName = (id: number, key: string) => `row:${id}:${key}`;

const toDefaults = (items: LightItem[], editable: RelationEditable[]): FormValues =>
  Object.fromEntries(
    items.flatMap((item) => editable.map(({ name }) => [toFieldName(item.ID, name), item[name]])),
  );

const NAME_PATTERN = /^row:(\d+):(.+)$/;

/** One item per dirty row, with only its dirty keys, in the order the rows were first edited */
const toBatchItems = (dirtyNames: string[], values: FormValues) => {
  const rows = new Map<number, Record<string, unknown>>();
  dirtyNames.forEach((name) => {
    const match = NAME_PATTERN.exec(name);
    if (match) {
      const id = Number(match[1]);
      rows.set(id, { ...rows.get(id), ID: id, [match[2]]: values[name] });
    }
  });
  return [...rows.values()];
};

const EditableCell = ({
  item,
  column,
  input,
  label,
}: {
  item: LightItem;
  column: Column;
  input: RelationEditable['input'];
  label: string;
}) => {
  const { value, onChange, onBlur, error } = useField(toFieldName(item.ID, column.name));
  const errorId = useId();
  const props = {
    'aria-label': `${column.title} ${label}`,
    'aria-invalid': error !== null,
    'aria-describedby': error === null ? undefined : errorId,
    onBlur,
  };
  return (
    <>
      {input === 'checkbox' ? (
        <input
          {...props}
          type="checkbox"
          checked={value === true}
          onChange={(event) => onChange(event.target.checked)}
        />
      ) : (
        <input
          {...props}
          type={input}
          value={toCellText(value)}
          onChange={(event) =>
            onChange(
              input === 'number'
                ? event.target.value === ''
                  ? null
                  : Number(event.target.value)
                : event.target.value,
            )
          }
        />
      )}
      {error !== null && (
        <span id={errorId} className="relation-grid__error">
          {error}
        </span>
      )}
    </>
  );
};

const EditorBody = ({ list, columns, editable, items, children }: EditorProps) => {
  const { isDirty, dirtyNames, errors, reset, setErrors, mergeDefaults } = useFormState();
  const values = useFormValues();
  const queryClient = useQueryClient();
  useReportDirty(`relation-grid:${list}`, isDirty);
  // The saved values of every row loaded so far, which Discard goes back to, and the label of each row
  const baseline = useRef<FormValues>({});
  const labels = useRef(new Map<number, string>());
  const [messages, setMessages] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const defaults = toDefaults(items, editable);
    items.forEach((item) => labels.current.set(item.ID, toRowLabel(item, columns)));
    baseline.current = { ...defaults, ...baseline.current };
    mergeDefaults(defaults);
  }, [items, editable, columns, mergeDefaults]);

  const toLabel = (id: number) =>
    labels.current.get(id) ?? inject(_t('ListGrid.ITEM', 'Item {id}'), { id: String(id) });

  const save = async () => {
    setMessages([]);
    const batch = toBatchItems(dirtyNames, values);
    if (batch.length > MAX_ROWS) {
      setMessages([_t('RelationGrid.TOO_MANY_ROWS', 'Save at most 100 changed rows at a time')]);
      return;
    }
    setIsSaving(true);
    try {
      const answer = await callApi<{ items: LightItem[] }>('PATCH', list, {
        body: { items: batch },
      });
      baseline.current = { ...baseline.current, ...toDefaults(answer?.items ?? [], editable) };
      reset(baseline.current);
      await queryClient.invalidateQueries({ queryKey: ['list', list] });
    } catch (failure) {
      if (!(failure instanceof Error)) {
        throw failure;
      }
      const items = failure instanceof ApiError ? failure.errors : [];
      if (items.length === 0) {
        setMessages(toErrorMessages(failure));
      } else {
        // A cell error is named after its row; an error with no field goes to the alert
        const cellErrors = items.filter((item) => item.field !== undefined);
        setErrors(
          cellErrors.map((item) => ({ ...item, field: toFieldName(item.id, item.field ?? '') })),
        );
        setMessages(
          items
            .filter((item) => item.field === undefined)
            .map((item) =>
              inject(_t('RelationGrid.BULK_FAILED_ROW', '{label}: {message}'), {
                label: toLabel(item.id),
                message: item.value ?? failure.message,
              }),
            ),
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  const renderCell = useCallback<CellRenderer>(
    (item, column) => {
      const field = editable.find(({ name }) => name === column.name);
      return field ? (
        <EditableCell
          item={item}
          column={column}
          input={field.input}
          label={toRowLabel(item, columns)}
        />
      ) : (
        toCellText(item[column.name])
      );
    },
    [editable, columns],
  );

  const alerts = [...messages, ...errors.map((error) => error.value ?? '')];

  return (
    <>
      <div className="relation-grid__editor-actions">
        <button
          type="button"
          className="btn btn-primary"
          aria-disabled={!isDirty || isSaving}
          onClick={() => {
            if (isDirty && !isSaving) {
              void save();
            }
          }}
        >
          {_t('RelationGrid.SAVE_CHANGES', 'Save changes')}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            setMessages([]);
            reset(baseline.current);
          }}
        >
          {_t('RelationGrid.DISCARD_CHANGES', 'Discard changes')}
        </button>
      </div>
      {alerts.length > 0 && (
        <div role="alert">
          {alerts.map((message, index) => (
            <p key={index}>{message}</p>
          ))}
        </div>
      )}
      {children(renderCell)}
    </>
  );
};

/** The editable columns of a relation grid, saved as one batch `PATCH` across pages */
export const RelationGridEditor = (props: EditorProps) => {
  // The first page's values start the form; later pages join through mergeDefaults
  const [initial] = useState(() => toDefaults(props.items, props.editable));
  return (
    <FormStateProvider defaultValues={initial} onSubmit={() => Promise.resolve()}>
      <EditorBody {...props} />
    </FormStateProvider>
  );
};
