import '../styles/shell/index.css';

export { bootShell } from './bootShell';
export { default as Button } from '../components/Button/Button';
export { default as BackButton } from '../components/Button/BackButton';
export { default as ModalCloseButton } from '../components/Modal/ModalCloseButton';
export { _t, sprintf, inject } from '../lib/i18n';
export { callApi, ApiError } from '../lib/api/api';
export { useQuery, useQueryClient } from '@tanstack/react-query';
export { Slot } from '../containers/AdminShell/Slot';
export { applyExtensions, useExtensions } from '../lib/modules/extensions';
export { useField, useFieldValue, useFormState, useFormValues } from '../lib/form/hooks';
export { useDirtyRegistry, useReportDirty } from '../lib/form/dirty';
export { FormEditScreen } from '../containers/AdminShell/FormEditScreen';
export type { FieldProps } from '../fields/types';
export type { RowAction } from '../containers/AdminShell/grid/ListGridRowActions';
export type { Extension } from '../lib/modules/extensions';
export type { FormEditScreenProps } from '../containers/AdminShell/FormEditScreen';
export type { FormState, FormValues, FieldState } from '../lib/form/context';
