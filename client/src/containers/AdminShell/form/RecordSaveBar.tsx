import { useEffect, useRef, useState } from 'react';
import type { ApiRecord } from '../../../contract/types';
import { ApiError } from '../../../lib/api/api';
import { useReportDirty } from '../../../lib/form/dirty';
import { useFormState, useFormValues } from '../../../lib/form/hooks';
import { _t } from '../../../lib/i18n';
import { applyExtensions, type Extension } from '../../../lib/modules/extensions';
import { logError } from '../../../lib/probe';
import { isRowActions, type RowAction } from '../grid/ListGridRowActions';
import { Slot } from '../Slot';
import { DeleteDialog } from './DeleteDialog';
import { ErrorList } from './ErrorList';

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
  onTakeToken: () => Promise<void>;
  onReload: () => Promise<void>;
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
  onTakeToken,
  onReload,
  onDelete,
}: SaveBarProps) => {
  const { errors, isDirty, isSubmitting, submit, setErrors } = useFormState();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  const [busyNames, setBusyNames] = useState<readonly string[]>([]);
  const busyRef = useRef(new Set<string>());
  const statusRef = useRef<HTMLDivElement>(null);
  const errorListRef = useRef<HTMLDivElement>(null);
  const submitAndReport = async () => {
    setAnnouncement('');
    await submit();
    setAttempt((count) => count + 1);
  };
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
    label: _t('Admin.SAVE', 'Save'),
    onClick: submitAndReport,
    disabled: isSubmitting || (!isCreate && !isDirty),
  };
  const actions = applyExtensions<RowAction[]>(
    extensions,
    'updateFormActions',
    canEdit ? [saveAction] : [],
    [record],
    isRowActions,
  );
  // A failed Overwrite or Delete shows as the form's own error
  const reportFailure = async (work: () => Promise<void>) => {
    try {
      await work();
    } catch (error) {
      if (error instanceof ApiError) {
        setErrors(error.errors);
      } else {
        logError('A record action failed', error);
      }
    }
  };
  // An action whose onClick returns a promise is busy until it settles
  const runAction = async (name: string, onClick: RowAction['onClick']) => {
    if (busyRef.current.has(name)) {
      return;
    }
    const pending = onClick();
    if (!(pending instanceof Promise)) {
      return;
    }
    busyRef.current.add(name);
    setBusyNames([...busyRef.current]);
    try {
      await reportFailure(() => pending);
    } finally {
      busyRef.current.delete(name);
      setBusyNames([...busyRef.current]);
    }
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
              void reportFailure(async () => {
                await onTakeToken();
                await submitAndReport();
              })
            }
          >
            {_t('Admin.OVERWRITE', 'Overwrite')}
          </button>
        </div>
      )}
      {actions.map(({ name, label, onClick, disabled }) => {
        const isBusy = busyNames.includes(name);
        return (
          <button
            key={name}
            type="button"
            className="btn btn-primary"
            aria-disabled={disabled || isBusy ? true : undefined}
            aria-busy={isBusy ? true : undefined}
            onClick={disabled || isBusy ? undefined : () => void runAction(name, onClick)}
          >
            {label}
          </button>
        );
      })}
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
