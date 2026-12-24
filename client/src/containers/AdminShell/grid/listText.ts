import type { LightItem } from '../../../contract/types';
import { ApiError } from '../../../lib/api/api';
import { _t, inject } from '../../../lib/i18n';
import { toCellText, type Column } from './ListTable';

/** The label of a row: its first column's text, else `Item <ID>` */
export const toRowLabel = (item: LightItem, columns: Column[]): string => {
  const text = columns.length > 0 ? toCellText(item[columns[0].name]) : '';
  return text === '' ? inject(_t('ListGrid.ITEM', 'Item {id}'), { id: String(item.ID) }) : text;
};

export const toErrorMessages = (error: Error): string[] =>
  error instanceof ApiError && error.errors.length > 0
    ? error.errors.map((item) => item.value ?? error.message)
    : [error.message];
