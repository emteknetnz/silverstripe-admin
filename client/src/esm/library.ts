import '../styles/shell/index.css';

export { bootShell } from './bootShell';
export { default as Button } from '../components/Button/Button';
export { default as BackButton } from '../components/Button/BackButton';
export { default as ModalCloseButton } from '../components/Modal/ModalCloseButton';
export { default as DialogBody } from '../components/Modal/DialogBody';
export { default as DialogFooter } from '../components/Modal/DialogFooter';
export { _t, sprintf, inject } from '../lib/i18n';
export { callApi, ApiError, getApiUrl } from '../lib/api/api';
export { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
export { Tree } from '../containers/AdminShell/tree/Tree';
export { toast, openModal } from '../containers/AdminShell/services';
export { openConfirm } from '../containers/AdminShell/openConfirm';
export { RecordlessForm } from '../containers/AdminShell/RecordlessForm';
export { useDocumentTitle } from '../containers/AdminShell/useDocumentTitle';
export { useApiRoot } from '../containers/AdminShell/ApiRootContext';
export { default as ApiTreePicker } from '../fields/ApiTreePicker';
export { default as StatusBadge } from '../components/StatusBadge/StatusBadge';
export { Slot } from '../containers/AdminShell/Slot';
export { applyExtensions, useExtensions } from '../lib/modules/extensions';
export { useField, useFieldValue, useFormState, useFormValues } from '../lib/form/hooks';
export { useDirtyRegistry, useReportDirty } from '../lib/form/dirty';
export { FormEditScreen } from '../containers/AdminShell/FormEditScreen';
export { useList, useLocalListState, useUrlListState } from '../containers/AdminShell/grid/useList';
export { ListTable } from '../containers/AdminShell/grid/ListTable';
export { ListGrid } from '../containers/AdminShell/grid/ListGrid';
export { RelationGrid } from '../containers/AdminShell/grid/RelationGrid';
export type { FieldProps } from '../fields/types';
export type { RecordlessFormProps } from '../containers/AdminShell/RecordlessForm';
export type { RowAction } from '../containers/AdminShell/grid/ListGridRowActions';
export type { Extension } from '../lib/modules/extensions';
export type { FormEditScreenProps } from '../containers/AdminShell/FormEditScreen';
export type {
  RecordActionsProps,
  RecordActionTools,
} from '../containers/AdminShell/form/recordActions';
export type { FormState, FormValues, FieldState } from '../lib/form/context';
export type { UseListOptions } from '../containers/AdminShell/grid/useList';
export type { Column, ListCellItem, ListTableProps } from '../containers/AdminShell/grid/ListTable';
export type { ListState } from '../containers/AdminShell/grid/useList';
export type { ListContext } from '../containers/AdminShell/grid/ListContext';
export type { ListBulkAction, ListToolbarItem } from '../containers/AdminShell/grid/ListBulk';
export type { ListGridProps } from '../containers/AdminShell/grid/ListGrid';
export type { TreeProps } from '../containers/AdminShell/tree/Tree';
export type { TreeItem, TreeItemNode } from '../containers/AdminShell/tree/useTreeData';
export type { MovePosition } from '../containers/AdminShell/tree/dropTarget';
export type { ApiRecord, LinkMenu } from '../contract/types';
