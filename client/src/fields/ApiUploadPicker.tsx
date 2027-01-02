/* eslint-disable jsx-a11y/control-has-associated-label -- FormFieldHolder labels the file input through its id */
import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { openModal } from '../containers/AdminShell/services';
import { ApiError, callApi } from '../lib/api/api';
import { uploadFile } from '../lib/api/uploadFile';
import { useSubmitHold } from '../lib/form/hooks';
import { _t, inject } from '../lib/i18n';
import { resolveComponent } from '../lib/modules/resolveComponent';
import ManyFilesPicker from './ManyFilesPicker';
import {
  ChooserDialog,
  readPicker,
  readSelectedTitle,
  readUploadAddress,
  toUploadedFile,
  type ChooserDialogProps,
} from './uploadPickerSupport';
import type { FieldProps } from './types';

/** A picker of one file, uploaded or chosen in the dialog of `chooser` */
const OneFilePicker = ({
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
  const list = data.picker?.list ?? '';
  const uploadAddress = readUploadAddress(data);
  const queryClient = useQueryClient();
  const [uploadError, setUploadError] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const hold = useSubmitHold();
  // The titles that the dialog gave, which show until and without a read of the record
  const [chosenTitles, setChosenTitles] = useState<Record<number, string>>({});
  const chooseRef = useRef<HTMLButtonElement>(null);
  const picker = readPicker(data);
  const canUpload = picker?.canUpload !== false;
  const Chooser = picker?.chooser === undefined ? null : resolveComponent(picker.chooser);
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
    try {
      const uploaded = toUploadedFile(await hold(uploadFile<unknown>(uploadAddress, chosen)));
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

  const choose = (files: { ID: number; Title: string }[]) => {
    const [chosen] = files;
    if (chosen) {
      setUploadError('');
      setChosenTitles((titles) => ({ ...titles, [chosen.ID]: chosen.Title }));
      onChange(chosen.ID);
    }
  };

  const openChooser = async () => {
    if (!Chooser || isUploading) {
      return;
    }
    const label = _t('Admin.UPLOAD_CHOOSE_EXISTING', 'Choose existing');
    const props: ChooserDialogProps = {
      component: Chooser,
      folderId: file.data?.parentId ?? picker?.folder ?? 0,
      isMultiple: false,
      extensions: picker?.extensions ?? [],
      maxFiles: null,
      chosenIds: fileId > 0 ? [fileId] : [],
      onChoose: choose,
    };
    await openModal(ChooserDialog, props, { title: label, size: 'xl' });
    chooseRef.current?.focus();
    onBlur();
  };

  const title = file.data?.Title || chosenTitles[fileId] || readSelectedTitle(data, fileId);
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
      {!isLocked && canUpload && (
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
        </>
      )}
      {!isLocked && Chooser && (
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
          aria-invalid={canUpload ? undefined : error !== ''}
          aria-disabled={isUploading || undefined}
          onClick={() => void openChooser()}
        >
          {_t('Admin.UPLOAD_CHOOSE_EXISTING', 'Choose existing')}
        </button>
      )}
      {uploadError !== '' && (
        <p className="upload-picker__error" role="alert">
          {uploadError}
        </p>
      )}
    </div>
  );
};

/** The client of a picker of kind `upload` */
const ApiUploadPicker = (props: FieldProps) =>
  readPicker(props.data)?.multiple === true ? (
    <ManyFilesPicker {...props} />
  ) : (
    <OneFilePicker {...props} />
  );

export default ApiUploadPicker;
