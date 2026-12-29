import { useEffect, useLayoutEffect, useRef, useState, type ComponentType } from 'react';
import type { ApiRecord } from '../../../contract/types';
import { useReportDirty } from '../../../lib/form/dirty';
import { useFormState, useFormValues } from '../../../lib/form/hooks';
import { _t } from '../../../lib/i18n';
import { applyExtensions, type Extension } from '../../../lib/modules/extensions';
import { isRowActions, type RowAction } from '../grid/ListGridRowActions';
import { Slot } from '../Slot';
import { DeleteDialog } from './DeleteDialog';
import { ErrorList } from './ErrorList';
import type { RecordActionTools, RecordActionsProps } from './recordActions';
import { useBusyActions } from './useBusyActions';
import { usePendingSubmit } from './usePendingSubmit';

export const DirtyReporter = ({ id }: { id: string }) => {
  const { isDirty } = useFormState();
  useReportDirty(id, isDirty);
  return null;
};

type FormSlotProps = { name: string; urls: string[] | undefined; record: ApiRecord | null };

/** One named slot, with the live values and dirty flag of the form around it */
export const FormSlot = ({ name, urls, record }: FormSlotProps) => {
  const values = useFormValues();
  const { isDirty } = useFormState();
  return <Slot key={name} urls={urls ?? []} slotProps={{ record, values, dirty: isDirty }} />;
};

export type SaveBarProps = {
  extensions: readonly Extension[];
  record: ApiRecord | null;
  actionUrls: string[] | undefined;
  isCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  conflict: boolean;
  savedLabel?: string;
  recordActions?: ComponentType<RecordActionsProps>;
  /** True when the API refused the last submit */
  isRefused: () => boolean;
  onTakeToken: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onReload: () => Promise<void>;
  onDiscard: () => void;
  onDelete: () => Promise<void>;
};

export const SaveBar = ({
  extensions,
  record,
  actionUrls,
  isCreate,
  canEdit,
  canDelete,
  conflict,
  savedLabel,
  recordActions: RecordActions,
  isRefused,
  onTakeToken,
  onRefresh,
  onReload,
  onDiscard,
  onDelete,
}: SaveBarProps) => {
  const { errors, isDirty, isSubmitting, submit, setErrors } = useFormState();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  const { run, isBusy, reportFailure } = useBusyActions(setErrors);
  const statusRef = useRef<HTMLDivElement>(null);
  const errorListRef = useRef<HTMLDivElement>(null);
  const { trackSubmit, getPendingSubmit } = usePendingSubmit(isRefused);
  const submitAndReport = async () => {
    setAnnouncement('');
    await submit();
    setAttempt((count) => count + 1);
  };
  const save = async () => {
    const pending = getPendingSubmit();
    if (pending) {
      return pending;
    }
    return isDirty ? trackSubmit(submitAndReport) : true;
  };
  // An action may call `save` from an earlier render, which would see an old dirty flag
  const latestSave = useRef(save);
  useLayoutEffect(() => {
    latestSave.current = save;
  });
  // After a submit has rendered its errors, focus the first problem and announce field errors
  useEffect(() => {
    if (attempt === 0) {
      return;
    }
    const firstInvalid =
      statusRef.current?.parentElement?.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (firstInvalid) {
      firstInvalid.focus();
      setAnnouncement(
        errors.length === 0 ? _t('Admin.FIELD_ERRORS', 'Some fields need attention.') : '',
      );
    } else {
      errorListRef.current?.focus();
    }
    // Only a finished submit moves focus, not each later change of the errors
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);
  const saveAction = {
    name: 'save',
    label:
      savedLabel !== undefined && !isCreate && !isDirty ? savedLabel : _t('Admin.SAVE', 'Save'),
    // An extension that wraps Save gets a promise of nothing
    onClick: async () => {
      await trackSubmit(submitAndReport);
    },
    disabled: isSubmitting || (!isCreate && !isDirty),
  };
  const actions = applyExtensions<RowAction[]>(
    extensions,
    'updateFormActions',
    canEdit ? [saveAction] : [],
    [record],
    isRowActions,
  );
  const tools: RecordActionTools = {
    save: () => latestSave.current(),
    refreshRecord: onRefresh,
    reload: onReload,
    discardChanges: onDiscard,
    run,
    isBusy,
  };
  return (
    <>
      <ErrorList ref={errorListRef} errors={errors} />
      {conflict && (
        <div role="alert" className="alert alert-warning">
          <p>{_t('Admin.EDIT_CONFLICT', 'This record changed since you opened it.')}</p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void reportFailure(onReload)}
          >
            {_t('Admin.RELOAD', 'Reload')}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() =>
              void reportFailure(() =>
                trackSubmit(async () => {
                  await onTakeToken();
                  await submitAndReport();
                }),
              )
            }
          >
            {_t('Admin.OVERWRITE', 'Overwrite')}
          </button>
        </div>
      )}
      {actions.map(({ name, label, onClick, disabled }) => {
        const isActionBusy = isBusy(name);
        return (
          <button
            key={name}
            type="button"
            className="btn btn-primary"
            aria-disabled={disabled || isActionBusy ? true : undefined}
            aria-busy={isActionBusy ? true : undefined}
            onClick={disabled || isActionBusy ? undefined : () => void run(name, onClick)}
          >
            {label}
          </button>
        );
      })}
      {RecordActions && record !== null && (
        <RecordActions record={record} extensions={extensions} tools={tools} />
      )}
      <div ref={statusRef} role="status" aria-label={_t('Admin.FORM_MESSAGES', 'Form messages')}>
        {announcement}
      </div>
      {canDelete && (
        <button
          type="button"
          className="btn btn-outline-danger"
          onClick={() => setConfirmingDelete(true)}
        >
          {_t('Admin.DELETE', 'Delete')}
        </button>
      )}
      <FormSlot name="actions" urls={actionUrls} record={record} />
      {confirmingDelete && (
        <DeleteDialog
          onCancel={() => setConfirmingDelete(false)}
          onConfirm={() =>
            void reportFailure(async () => {
              try {
                await onDelete();
              } finally {
                setConfirmingDelete(false);
              }
            })
          }
        />
      )}
    </>
  );
};
