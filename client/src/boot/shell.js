/* global window, document */
import React from 'react';
import { createRoot } from 'react-dom/client';
import Injector from 'lib/Injector';
import Config from 'lib/Config';
import registerComponents from 'boot/registerComponents';
import AdminShell from 'containers/AdminShell/AdminShell';
import { useQuery, useQueryClient } from '@tanstack/react-query';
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
import PageScreen from 'containers/AdminShell/PageScreen/PageScreen';
import ReportScreen from 'containers/AdminShell/ReportScreen';
import FileScreen from 'containers/AdminShell/FileScreen';
import TreePicker from 'containers/AdminShell/fields/TreePicker';
import SearchPicker from 'containers/AdminShell/fields/SearchPicker';
import UnsupportedField from 'containers/AdminShell/fields/UnsupportedField';

window.ss = window.ss || {};
window.ss.shell = window.ss.shell || { sectionComponents: {}, fieldComponents: {} };
Object.assign(window.ss.shell, {
  api: { callApi, ApiError },
  hooks: {
    useQuery,
    useQueryClient,
    useFormState,
    useField,
    useFieldValue,
  },
  components: {
    SchemaForm,
    RhfAdapter,
    ErrorList,
    RelationRows,
    RelationGrid,
    UnsupportedField,
    FormEditScreen,
    Slot,
  },
  lib: {
    fieldHolder,
    normaliseFields,
    buildDefaultValues,
    lazyComponent,
    useExtensions,
    applyExtensions,
    injector: (name) => Injector.component.get(name),
  },
});

export const bootShell = async () => {
  const root = await callApi('GET', Config.get('apiUrl'));
  Object.assign(window.ss.config, root.config);
  window.ss.shell.root = root;
  window.ss.shell.sectionComponents.PageScreen = PageScreen;
  window.ss.shell.sectionComponents.ReportScreen = ReportScreen;
  window.ss.shell.sectionComponents.FileScreen = FileScreen;
  registerComponents();
  Injector.component.registerMany({
    ApiTreePicker: TreePicker,
    ApiSinglePicker: SearchPicker,
    ApiMultiPicker: SearchPicker,
    ApiUnsupportedField: UnsupportedField,
    RelationGrid,
    ...window.ss.shell.fieldComponents,
  });
  Injector.init(() => {
    createRoot(document.getElementById('shell-root')).render(<AdminShell />);
  });
  window.setTimeout(() => Injector.load(), 0);
};
