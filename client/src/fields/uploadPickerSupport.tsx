import type { ComponentType } from 'react';
import { isRecord } from './selectSupport';
import type { FieldProps } from './types';

export type FileFacts = { ID: number; Title: string; thumbnail: string; parentId: number | null };

export const readSelectedTitle = (data: FieldProps['data'], value: unknown): string => {
  const match = data.picker?.selected.find((item) => item.ID === value);
  return match?.Title ?? '';
};

export const readUploadAddress = ({ picker }: FieldProps['data']): string =>
  picker !== undefined && 'upload' in picker ? picker.upload : '';

export const readPicker = ({ picker }: FieldProps['data']) =>
  picker?.kind === 'upload' ? picker : undefined;

/** The folder of a record, 0 for the top level */
const readParentId = (meta: Record<string, unknown>): number | null => {
  if (!Array.isArray(meta.ancestors)) {
    return null;
  }
  const parent: unknown = meta.ancestors.at(-1);
  if (parent === undefined) {
    return 0;
  }
  return isRecord(parent) && typeof parent.ID === 'number' ? parent.ID : null;
};

export const toUploadedFile = (record: unknown): FileFacts | null => {
  if (!isRecord(record) || typeof record.ID !== 'number') {
    return null;
  }
  const meta = isRecord(record.meta) ? record.meta : {};
  const { thumbnail } = meta;
  return {
    parentId: readParentId(meta),
    ID: record.ID,
    Title: typeof record.Title === 'string' ? record.Title : '',
    thumbnail: typeof thumbnail === 'string' ? thumbnail : '',
  };
};

export type ChooserDialogProps = Record<string, unknown> & {
  component: ComponentType<Record<string, unknown>>;
};

// openModal() wants a component that names `onClose`, which a resolved one does not
export const ChooserDialog = ({ component: Component, ...props }: ChooserDialogProps) => (
  <Component {...props} />
);
