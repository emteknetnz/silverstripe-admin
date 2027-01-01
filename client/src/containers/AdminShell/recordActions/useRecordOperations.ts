import { useQueryClient } from '@tanstack/react-query';
import type { ApiRecord } from '../../../contract/types';
import { callApi } from '../../../lib/api/api';
import { useFormState } from '../../../lib/form/hooks';
import { inject } from '../../../lib/i18n';
import { openConfirm } from '../openConfirm';
import { toast } from '../services';

type RecordOperationsOptions = {
  record: ApiRecord;
  /** The address of the list that holds the record */
  listUrl: string;
  /** Reads again what else shows the record, after an operation that succeeded */
  onChanged: (name: string) => void;
};

/** What the actions of a record share: the question before an operation, the operation and its notice */
export const useRecordOperations = ({ record, listUrl, onChanged }: RecordOperationsOptions) => {
  const queryClient = useQueryClient();
  const { setErrors } = useFormState();

  const isConfirmed = async (
    name: string,
    label: string,
    options?: { message?: string; isDangerous?: boolean },
  ) => {
    const message = options?.message ?? record.meta.confirm?.[name];
    return (
      message === undefined ||
      openConfirm({ ...options, title: label, message, confirmLabel: label })
    );
  };

  const runOperation = async <T = ApiRecord>(name: string, body: Record<string, unknown> = {}) => {
    // The message of an earlier refusal must not stand beside the notice of this attempt
    setErrors([]);
    // The API refuses a POST with no JSON body
    const answer = await callApi<T>('POST', `${listUrl}/${record.ID}:${name}`, { body });
    onChanged(name);
    void queryClient.invalidateQueries({ queryKey: ['list', listUrl] });
    return answer;
  };

  /** Shows a notice that names the type and the title of a record */
  const notify = (template: string, { meta }: ApiRecord) => {
    toast(inject(template, { name: meta.typeTitle ?? '', title: meta.title ?? '' }));
  };

  return { isConfirmed, runOperation, notify };
};
