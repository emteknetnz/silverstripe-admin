/* global window, document */
import React from 'react';
import { createRoot } from 'react-dom/client';
import Injector from 'lib/Injector';
import registerComponents from 'boot/registerComponents';
import AdminShell from 'containers/AdminShell/AdminShell';
import { callApi } from 'containers/AdminShell/api';
import PageScreen from 'containers/AdminShell/PageScreen/PageScreen';
import ReportScreen from 'containers/AdminShell/ReportScreen';
import FileScreen from 'containers/AdminShell/FileScreen';
import TreePicker from 'containers/AdminShell/fields/TreePicker';
import SearchPicker from 'containers/AdminShell/fields/SearchPicker';
import LinkField from 'containers/AdminShell/fields/LinkField';
import UnsupportedField from 'containers/AdminShell/fields/UnsupportedField';

window.ss = window.ss || {};
window.ss.shell = window.ss.shell || { sectionComponents: {}, fieldComponents: {}, api: { callApi } };

const bootShell = () => {
  window.ss.shell.sectionComponents.PageScreen = PageScreen;
  window.ss.shell.sectionComponents.ReportScreen = ReportScreen;
  window.ss.shell.sectionComponents.FileScreen = FileScreen;
  registerComponents();
  Injector.component.registerMany({
    ApiTreePicker: TreePicker,
    ApiSinglePicker: SearchPicker,
    ApiMultiPicker: SearchPicker,
    LinkField,
    ApiUnsupportedField: UnsupportedField,
    ...window.ss.shell.fieldComponents,
  });
  Injector.init(() => {
    createRoot(document.getElementById('shell-root')).render(<AdminShell />);
  });
  window.setTimeout(() => Injector.load(), 0);
};

window.onload = bootShell;
