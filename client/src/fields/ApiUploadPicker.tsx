/* eslint-disable jsx-a11y/control-has-associated-label -- FormFieldHolder labels the file input through its id */
import { useState } from 'react';
import type { ChangeEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, callApi } from '../lib/api/api';
import { useSubmitHold } from '../lib/form/hooks';
import { _t } from '../lib/i18n';
import { isRecord } from './selectSupport';
import type { FieldProps } from './types';

type UploadedFile = { ID: number; Title: string; thumbnail: string };

const readSelectedTitle = (data: FieldProps['data'], value: unknown): string => {
  const match = data.picker?.selected.find((item) => item.ID === value);
  return match?.Title ?? '';
};

const readUploadAddress = ({ picker }: FieldProps['data']): string =>
  picker !== undefined && 'upload' in picker ? picker.upload : '';

const toUploadedFile = (record: unknown): UploadedFile | null => {
  if (!isRecord(record) || typeof record.ID !== 'number') {
    return null;
  }
  const thumbnail = isRecord(record.meta) ? record.meta.thumbnail : '';
  return {
    ID: record.ID,
    Title: typeof record.Title === 'string' ? record.Title : '',
    thumbnail: typeof thumbnail === 'string' ? thumbnail : '',
  };
};

/** The client of a picker of kind `upload`: one file, sent to the upload address as the part `file` */
const ApiUploadPicker = ({
  id,
  data,
  value,
  onChange,
  onBlur,
  message,
  readOnly,
  disabled,
  describedBy,
}: FieldProps) => {
  const list = data.picker?.list ?? '';
  const uploadAddress = readUploadAddress(data);
  const queryClient = useQueryClient();
  const [uploadError, setUploadError] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const hold = useSubmitHold();
  const fileId = typeof value === 'number' && value > 0 ? value : 0;
  const isLocked = readOnly || disabled;

  const file = useQuery({
    queryKey: ['file', list, fileId],
    queryFn: async () => toUploadedFile(await callApi<unknown>('GET', `${list}/${fileId}`)),
    enabled: fileId > 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const chosen = input.files?.[0];
    if (!chosen || isUploading) {
      return;
    }
    setUploadError('');
    setIsUploading(true);
    const body = new FormData();
    body.append('file', chosen);
    try {
      const uploaded = toUploadedFile(
        await hold(callApi<unknown>('POST', uploadAddress, { body })),
      );
      if (uploaded) {
        queryClient.setQueryData(['file', list, uploaded.ID], uploaded);
        onChange(uploaded.ID);
      }
    } catch (error) {
      setUploadError(
        error instanceof ApiError
          ? error.message
          : _t('Admin.UPLOAD_FAILED', 'The file could not be uploaded'),
      );
    }
    input.value = '';
    setIsUploading(false);
  };

  const title = file.data?.Title || readSelectedTitle(data, fileId);
  const thumbnail = file.data?.thumbnail ?? '';
  const error = uploadError || message || '';

  return (
    <div className="upload-picker">
      {fileId > 0 && (
        <div className="upload-picker__file">
          {thumbnail !== '' && (
            <img className="upload-picker__thumbnail" src={thumbnail} alt={title} />
          )}
          <span>{title}</span>
          {!isLocked && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={isUploading}
              onClick={() => {
                setUploadError('');
                onChange(0);
              }}
            >
              {_t('Admin.UPLOAD_REMOVE', 'Remove')}
            </button>
          )}
        </div>
      )}
      {!isLocked && (
        <>
          <input
            type="file"
            id={id}
            aria-describedby={describedBy}
            aria-invalid={error !== ''}
            // Not `disabled`, which would drop the focus of the input
            aria-disabled={isUploading || undefined}
            onClick={(event) => isUploading && event.preventDefault()}
            onChange={(event) => void upload(event)}
            onBlur={() => onBlur()}
          />
          <div role="status">{isUploading ? _t('Admin.UPLOADING', 'Uploading...') : ''}</div>
          <p className="upload-picker__note">
            {_t(
              'Admin.UPLOAD_CHOOSE_EXISTING_UNSUPPORTED',
              'Choosing an existing file is not supported yet',
            )}
          </p>
        </>
      )}
      {uploadError !== '' && (
        <p className="upload-picker__error" role="alert">
          {uploadError}
        </p>
      )}
    </div>
  );
};

export default ApiUploadPicker;
