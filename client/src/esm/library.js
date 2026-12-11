import '../styles/shell/index.css';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Injector from 'lib/Injector';
import { callApi, ApiError } from 'containers/AdminShell/api';
import { useFormState, useField, useFieldValue } from 'containers/AdminShell/FormContext';
import { normaliseFields, buildDefaultValues } from 'containers/AdminShell/schemaFields';
import fieldHolder from 'components/FieldHolder/FieldHolder';
import { lazyComponent } from 'containers/AdminShell/moduleLoader';
import SchemaForm from 'containers/AdminShell/SchemaForm';
import RhfAdapter from 'containers/AdminShell/RhfAdapter';
import ErrorList from 'containers/AdminShell/ErrorList';
import RelationRows from 'containers/AdminShell/RelationRows';
import RelationGrid from 'containers/AdminShell/RelationGrid/RelationGrid';
import FormEditScreen from 'containers/AdminShell/FormEditScreen';
import Slot from 'containers/AdminShell/Slot';
import { useExtensions, applyExtensions } from 'containers/AdminShell/extensions';
import UnsupportedField from 'containers/AdminShell/fields/UnsupportedField';

export { bootShell } from 'boot/shell';
export {
  callApi,
  ApiError,
  useQuery,
  useQueryClient,
  useFormState,
  useField,
  useFieldValue,
  SchemaForm,
  RhfAdapter,
  ErrorList,
  RelationRows,
  RelationGrid,
  UnsupportedField,
  fieldHolder,
  normaliseFields,
  buildDefaultValues,
  lazyComponent,
  FormEditScreen,
  Slot,
  useExtensions,
  applyExtensions,
};

export const injector = (name) => Injector.component.get(name);

export const resolveComponent = (className) => {
  const registry = JSON.parse(document.getElementById('ss-boot').textContent).registry || {};
  return registry[className] ? lazyComponent(registry[className]) : null;
};
