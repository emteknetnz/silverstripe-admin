"use strict";
(self["webpackChunksilverstripe_admin"] = self["webpackChunksilverstripe_admin"] || []).push([["shell"],{

/***/ "./client/src/boot/registerComponents.js":
/*!***********************************************!*\
  !*** ./client/src/boot/registerComponents.js ***!
  \***********************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _reduxForm = __webpack_require__(/*! redux-form */ "./node_modules/redux-form/es/index.js");
var _Injector = _interopRequireDefault(__webpack_require__(/*! lib/Injector */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/Injector.js"));
var _ActionMenu = _interopRequireDefault(__webpack_require__(/*! components/ActionMenu/ActionMenu */ "./client/src/components/ActionMenu/ActionMenu.js"));
var _Badge = _interopRequireDefault(__webpack_require__(/*! components/Badge/Badge */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Badge/Badge.js"));
var _Button = _interopRequireDefault(__webpack_require__(/*! components/Button/Button */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Button/Button.js"));
var _BackButton = _interopRequireDefault(__webpack_require__(/*! components/Button/BackButton */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Button/BackButton.js"));
var _TextField = _interopRequireDefault(__webpack_require__(/*! components/TextField/TextField */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/TextField/TextField.js"));
var _HiddenField = _interopRequireDefault(__webpack_require__(/*! components/HiddenField/HiddenField */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/HiddenField/HiddenField.js"));
var _DateField = _interopRequireDefault(__webpack_require__(/*! components/DateField/DateField */ "./client/src/components/DateField/DateField.js"));
var _TimeField = _interopRequireDefault(__webpack_require__(/*! components/TimeField/TimeField */ "./client/src/components/TimeField/TimeField.js"));
var _DatetimeField = _interopRequireDefault(__webpack_require__(/*! components/DatetimeField/DatetimeField */ "./client/src/components/DatetimeField/DatetimeField.js"));
var _CheckboxField = _interopRequireDefault(__webpack_require__(/*! components/CheckboxField/CheckboxField */ "./client/src/components/CheckboxField/CheckboxField.js"));
var _CheckboxSetField = _interopRequireDefault(__webpack_require__(/*! components/CheckboxSetField/CheckboxSetField */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/CheckboxSetField/CheckboxSetField.js"));
var _OptionsetField = _interopRequireDefault(__webpack_require__(/*! components/OptionsetField/OptionsetField */ "./client/src/components/OptionsetField/OptionsetField.js"));
var _GridField = _interopRequireDefault(__webpack_require__(/*! components/GridField/GridField */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/GridField/GridField.js"));
var _GridFieldActions = _interopRequireDefault(__webpack_require__(/*! components/GridFieldActions/GridFieldActions */ "./client/src/components/GridFieldActions/GridFieldActions.js"));
var _SingleSelectField = _interopRequireDefault(__webpack_require__(/*! components/SingleSelectField/SingleSelectField */ "./client/src/components/SingleSelectField/SingleSelectField.js"));
var _PopoverField = _interopRequireDefault(__webpack_require__(/*! components/PopoverField/PopoverField */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/PopoverField/PopoverField.js"));
var _HeaderField = _interopRequireDefault(__webpack_require__(/*! components/HeaderField/HeaderField */ "./client/src/components/HeaderField/HeaderField.js"));
var _LiteralField = _interopRequireDefault(__webpack_require__(/*! components/LiteralField/LiteralField */ "./client/src/components/LiteralField/LiteralField.js"));
var _HtmlReadonlyField = _interopRequireDefault(__webpack_require__(/*! components/HtmlReadonlyField/HtmlReadonlyField */ "./client/src/components/HtmlReadonlyField/HtmlReadonlyField.js"));
var _LookupField = _interopRequireDefault(__webpack_require__(/*! components/LookupField/LookupField */ "./client/src/components/LookupField/LookupField.js"));
var _CompositeField = _interopRequireDefault(__webpack_require__(/*! components/CompositeField/CompositeField */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/CompositeField/CompositeField.js"));
var _DependentCompositeField = _interopRequireDefault(__webpack_require__(/*! components/DependentCompositeField/DependentCompositeField */ "./client/src/components/DependentCompositeField/DependentCompositeField.js"));
var _LabelField = _interopRequireDefault(__webpack_require__(/*! components/LabelField/LabelField */ "./client/src/components/LabelField/LabelField.js"));
var _Tabs = _interopRequireDefault(__webpack_require__(/*! components/Tabs/Tabs */ "./client/src/components/Tabs/Tabs.js"));
var _TabItem = _interopRequireDefault(__webpack_require__(/*! components/Tabs/TabItem */ "./client/src/components/Tabs/TabItem.js"));
var _FormAction = _interopRequireDefault(__webpack_require__(/*! components/FormAction/FormAction */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/FormAction/FormAction.js"));
var _FieldGroup = _interopRequireDefault(__webpack_require__(/*! components/FieldGroup/FieldGroup */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/FieldGroup/FieldGroup.js"));
var _TreeDropdownField = _interopRequireDefault(__webpack_require__(/*! components/TreeDropdownField/TreeDropdownField */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/TreeDropdownField/TreeDropdownField.js"));
var _TreeView = _interopRequireDefault(__webpack_require__(/*! components/TreeView/TreeView */ "./client/src/components/TreeView/TreeView.js"));
var _StatusBadge = _interopRequireDefault(__webpack_require__(/*! components/StatusBadge/StatusBadge */ "./client/src/components/StatusBadge/StatusBadge.js"));
var _FormBuilderModal = _interopRequireDefault(__webpack_require__(/*! components/FormBuilderModal/FormBuilderModal */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/FormBuilderModal/FormBuilderModal.js"));
var _NotFoundComponent = _interopRequireDefault(__webpack_require__(/*! components/NotFoundComponent/NotFoundComponent */ "./client/src/components/NotFoundComponent/NotFoundComponent.js"));
var _Form = _interopRequireDefault(__webpack_require__(/*! components/Form/Form */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Form/Form.js"));
var _FormAlert = _interopRequireDefault(__webpack_require__(/*! components/FormAlert/FormAlert */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/FormAlert/FormAlert.js"));
var _Preview = _interopRequireDefault(__webpack_require__(/*! components/Preview/Preview */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Preview/Preview.js"));
var _Form2 = _interopRequireDefault(__webpack_require__(/*! containers/Form/Form */ "./client/src/containers/Form/Form.js"));
var _UsedOnTable = _interopRequireDefault(__webpack_require__(/*! components/UsedOnTable/UsedOnTable */ "./client/src/components/UsedOnTable/UsedOnTable.js"));
var _Loading = _interopRequireDefault(__webpack_require__(/*! components/Loading/Loading */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Loading/Loading.js"));
var _CircularLoading = _interopRequireDefault(__webpack_require__(/*! components/Loading/CircularLoading */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Loading/CircularLoading.js"));
var _VersionedBadge = _interopRequireDefault(__webpack_require__(/*! components/VersionedBadge/VersionedBadge */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/VersionedBadge/VersionedBadge.js"));
var _ViewModeToggle = _interopRequireDefault(__webpack_require__(/*! components/ViewModeToggle/ViewModeToggle */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/ViewModeToggle/ViewModeToggle.js"));
var _ResizeAware = _interopRequireDefault(__webpack_require__(/*! components/ResizeAware/ResizeAware */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/ResizeAware/ResizeAware.js"));
var _Tag = _interopRequireDefault(__webpack_require__(/*! components/Tag/Tag */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Tag/Tag.js"));
var _TagList = _interopRequireDefault(__webpack_require__(/*! components/Tag/TagList */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Tag/TagList.js"));
var _CompactTagList = _interopRequireDefault(__webpack_require__(/*! components/Tag/CompactTagList */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Tag/CompactTagList.js"));
var _Tip = _interopRequireDefault(__webpack_require__(/*! components/Tip/Tip */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Tip/Tip.js"));
var _Search = _interopRequireDefault(__webpack_require__(/*! components/Search/Search */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Search/Search.js"));
var _SearchToggle = _interopRequireDefault(__webpack_require__(/*! components/Search/SearchToggle */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Search/SearchToggle.js"));
var _NumberField = _interopRequireDefault(__webpack_require__(/*! components/NumberField/NumberField */ "./client/src/components/NumberField/NumberField.js"));
var _PopoverOptionSet = _interopRequireDefault(__webpack_require__(/*! components/PopoverOptionSet/PopoverOptionSet */ "./client/src/components/PopoverOptionSet/PopoverOptionSet.js"));
var _ToastsContainer = _interopRequireDefault(__webpack_require__(/*! containers/ToastsContainer/ToastsContainer */ "./client/src/containers/ToastsContainer/ToastsContainer.js"));
var _ListboxField = _interopRequireDefault(__webpack_require__(/*! components/ListboxField/ListboxField */ "./client/src/components/ListboxField/ListboxField.js"));
var _SearchableDropdownField = _interopRequireDefault(__webpack_require__(/*! components/SearchableDropdownField/SearchableDropdownField */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/SearchableDropdownField/SearchableDropdownField.js"));
var _SudoModePasswordField = _interopRequireDefault(__webpack_require__(/*! components/SudoModePasswordField/SudoModePasswordField */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/SudoModePasswordField/SudoModePasswordField.js"));
var _Paginator = _interopRequireDefault(__webpack_require__(/*! components/Paginator/Paginator */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Paginator/Paginator.js"));
var _UnsavedChangesIndicator = _interopRequireDefault(__webpack_require__(/*! components/UnsavedChangesIndicator/UnsavedChangesIndicator */ "./client/src/components/UnsavedChangesIndicator/UnsavedChangesIndicator.js"));
var _UnsavedChangesIndicatorTimer = _interopRequireDefault(__webpack_require__(/*! components/UnsavedChangesIndicator/UnsavedChangesIndicatorTimer */ "./client/src/components/UnsavedChangesIndicator/UnsavedChangesIndicatorTimer.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
var _default = () => {
  _Injector.default.component.registerMany({
    ActionMenu: _ActionMenu.default,
    Badge: _Badge.default,
    Button: _Button.default,
    BackButton: _BackButton.default,
    TextField: _TextField.default,
    HiddenField: _HiddenField.default,
    DateField: _DateField.default,
    TimeField: _TimeField.default,
    DatetimeField: _DatetimeField.default,
    CheckboxField: _CheckboxField.default,
    CheckboxSetField: _CheckboxSetField.default,
    OptionsetField: _OptionsetField.default,
    GridField: _GridField.default,
    GridFieldActions: _GridFieldActions.default,
    FieldGroup: _FieldGroup.default,
    SingleSelectField: _SingleSelectField.default,
    PopoverField: _PopoverField.default,
    HeaderField: _HeaderField.default,
    LiteralField: _LiteralField.default,
    HtmlReadonlyField: _HtmlReadonlyField.default,
    LookupField: _LookupField.default,
    CompositeField: _CompositeField.default,
    DependentCompositeField: _DependentCompositeField.default,
    Tabs: _Tabs.default,
    TabItem: _TabItem.default,
    FormAction: _FormAction.default,
    LabelField: _LabelField.default,
    TreeDropdownField: _TreeDropdownField.default,
    TreeView: _TreeView.default,
    StatusBadge: _StatusBadge.default,
    Preview: _Preview.default,
    ReduxForm: _Form2.default,
    ReduxFormField: _reduxForm.Field,
    Form: _Form.default,
    FormAlert: _FormAlert.default,
    FormBuilderModal: _FormBuilderModal.default,
    NotFoundComponent: _NotFoundComponent.default,
    UsedOnTable: _UsedOnTable.default,
    Loading: _Loading.default,
    CircularLoading: _CircularLoading.default,
    VersionedBadge: _VersionedBadge.default,
    ViewModeToggle: _ViewModeToggle.default,
    ResizeAware: _ResizeAware.default,
    Tag: _Tag.default,
    TagList: _TagList.default,
    CompactTagList: _CompactTagList.default,
    Tip: _Tip.default,
    Search: _Search.default,
    SearchToggle: _SearchToggle.default,
    NumberField: _NumberField.default,
    PopoverOptionSet: _PopoverOptionSet.default,
    ToastsContainer: _ToastsContainer.default,
    ListboxField: _ListboxField.default,
    SearchableDropdownField: _SearchableDropdownField.default,
    SudoModePasswordField: _SudoModePasswordField.default,
    Paginator: _Paginator.default,
    UnsavedChangesIndicator: _UnsavedChangesIndicator.default,
    UnsavedChangesIndicatorTimer: _UnsavedChangesIndicatorTimer.default
  });
};
exports["default"] = _default;

/***/ }),

/***/ "./client/src/boot/shell.js":
/*!**********************************!*\
  !*** ./client/src/boot/shell.js ***!
  \**********************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.bootShell = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _client = __webpack_require__(/*! react-dom/client */ "./node_modules/react-dom/client.js");
var _Injector = _interopRequireDefault(__webpack_require__(/*! lib/Injector */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/Injector.js"));
var _Config = _interopRequireDefault(__webpack_require__(/*! lib/Config */ "./client/src/lib/Config.js"));
var _registerComponents = _interopRequireDefault(__webpack_require__(/*! boot/registerComponents */ "./client/src/boot/registerComponents.js"));
var _AdminShell = _interopRequireDefault(__webpack_require__(/*! containers/AdminShell/AdminShell */ "./client/src/containers/AdminShell/AdminShell.js"));
var _reactQuery = __webpack_require__(/*! @tanstack/react-query */ "./node_modules/@tanstack/react-query/build/modern/index.cjs");
var _api = __webpack_require__(/*! containers/AdminShell/api */ "./client/src/containers/AdminShell/api.js");
var _FormContext = __webpack_require__(/*! containers/AdminShell/FormContext */ "./client/src/containers/AdminShell/FormContext.js");
var _schemaFields = __webpack_require__(/*! containers/AdminShell/schemaFields */ "./client/src/containers/AdminShell/schemaFields.js");
var _FieldHolder = _interopRequireDefault(__webpack_require__(/*! components/FieldHolder/FieldHolder */ "./client/src/components/FieldHolder/FieldHolder.js"));
var _moduleLoader = __webpack_require__(/*! containers/AdminShell/moduleLoader */ "./client/src/containers/AdminShell/moduleLoader.js");
var _SchemaForm = _interopRequireDefault(__webpack_require__(/*! containers/AdminShell/SchemaForm */ "./client/src/containers/AdminShell/SchemaForm.js"));
var _RhfAdapter = _interopRequireDefault(__webpack_require__(/*! containers/AdminShell/RhfAdapter */ "./client/src/containers/AdminShell/RhfAdapter.js"));
var _ErrorList = _interopRequireDefault(__webpack_require__(/*! containers/AdminShell/ErrorList */ "./client/src/containers/AdminShell/ErrorList.js"));
var _RelationRows = _interopRequireDefault(__webpack_require__(/*! containers/AdminShell/RelationRows */ "./client/src/containers/AdminShell/RelationRows.js"));
var _RelationGrid = _interopRequireDefault(__webpack_require__(/*! containers/AdminShell/RelationGrid/RelationGrid */ "./client/src/containers/AdminShell/RelationGrid/RelationGrid.js"));
var _PageScreen = _interopRequireDefault(__webpack_require__(/*! containers/AdminShell/PageScreen/PageScreen */ "./client/src/containers/AdminShell/PageScreen/PageScreen.js"));
var _ReportScreen = _interopRequireDefault(__webpack_require__(/*! containers/AdminShell/ReportScreen */ "./client/src/containers/AdminShell/ReportScreen.js"));
var _FileScreen = _interopRequireDefault(__webpack_require__(/*! containers/AdminShell/FileScreen */ "./client/src/containers/AdminShell/FileScreen.js"));
var _TreePicker = _interopRequireDefault(__webpack_require__(/*! containers/AdminShell/fields/TreePicker */ "./client/src/containers/AdminShell/fields/TreePicker.js"));
var _SearchPicker = _interopRequireDefault(__webpack_require__(/*! containers/AdminShell/fields/SearchPicker */ "./client/src/containers/AdminShell/fields/SearchPicker.js"));
var _UnsupportedField = _interopRequireDefault(__webpack_require__(/*! containers/AdminShell/fields/UnsupportedField */ "./client/src/containers/AdminShell/fields/UnsupportedField.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
window.ss = window.ss || {};
window.ss.shell = window.ss.shell || {
  sectionComponents: {},
  fieldComponents: {}
};
Object.assign(window.ss.shell, {
  api: {
    callApi: _api.callApi,
    ApiError: _api.ApiError
  },
  hooks: {
    useQuery: _reactQuery.useQuery,
    useQueryClient: _reactQuery.useQueryClient,
    useFormState: _FormContext.useFormState,
    useField: _FormContext.useField,
    useFieldValue: _FormContext.useFieldValue
  },
  components: {
    SchemaForm: _SchemaForm.default,
    RhfAdapter: _RhfAdapter.default,
    ErrorList: _ErrorList.default,
    RelationRows: _RelationRows.default,
    RelationGrid: _RelationGrid.default,
    UnsupportedField: _UnsupportedField.default
  },
  lib: {
    fieldHolder: _FieldHolder.default,
    normaliseFields: _schemaFields.normaliseFields,
    buildDefaultValues: _schemaFields.buildDefaultValues,
    lazyComponent: _moduleLoader.lazyComponent,
    injector: name => _Injector.default.component.get(name)
  }
});
const bootShell = async () => {
  const root = await (0, _api.callApi)('GET', _Config.default.get('apiUrl'));
  Object.assign(window.ss.config, root.config);
  window.ss.shell.root = root;
  window.ss.shell.sectionComponents.PageScreen = _PageScreen.default;
  window.ss.shell.sectionComponents.ReportScreen = _ReportScreen.default;
  window.ss.shell.sectionComponents.FileScreen = _FileScreen.default;
  (0, _registerComponents.default)();
  _Injector.default.component.registerMany({
    ApiTreePicker: _TreePicker.default,
    ApiSinglePicker: _SearchPicker.default,
    ApiMultiPicker: _SearchPicker.default,
    ApiUnsupportedField: _UnsupportedField.default,
    RelationGrid: _RelationGrid.default,
    ...window.ss.shell.fieldComponents
  });
  _Injector.default.init(() => {
    (0, _client.createRoot)(document.getElementById('shell-root')).render(_react.default.createElement(_AdminShell.default, null));
  });
  window.setTimeout(() => _Injector.default.load(), 0);
};
exports.bootShell = bootShell;

/***/ }),

/***/ "./client/src/bundles/shell.js":
/*!*************************************!*\
  !*** ./client/src/bundles/shell.js ***!
  \*************************************/
/***/ (function(__unused_webpack_module, __unused_webpack_exports, __webpack_require__) {



var _shell = __webpack_require__(/*! boot/shell */ "./client/src/boot/shell.js");
window.onload = _shell.bootShell;

/***/ }),

/***/ "./client/src/components/ActionMenu/ActionMenu.js":
/*!********************************************************!*\
  !*** ./client/src/components/ActionMenu/ActionMenu.js ***!
  \********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const ActionMenu = ({
  className = '',
  dropdownToggleClassNames = ['action-menu__toggle', 'btn', 'btn--no-text', 'btn--icon-xl'],
  dropdownToggleProps = {},
  dropdownToggleChildren = _react.default.createElement("span", {
    className: "font-icon-dot-3",
    "aria-hidden": "true"
  }),
  dropdownMenuProps = {},
  toggleCallback,
  children,
  ...restProps
}) => {
  const [isOpen, setIsOpen] = (0, _react.useState)(false);
  const toggle = event => {
    if (toggleCallback) {
      toggleCallback(event);
    }
    window.setTimeout(() => setIsOpen(!isOpen), 0);
  };
  const toggleClassName = (0, _classnames.default)(dropdownToggleClassNames, dropdownToggleProps.className);
  const menuClassName = (0, _classnames.default)('action-menu__dropdown', dropdownMenuProps.className);
  const toggleText = _i18n.default._t('Admin.ACTIONS', 'View actions');
  return _react.default.createElement(_reactstrap.Dropdown, _extends({
    className: (0, _classnames.default)('action-menu', className),
    isOpen: isOpen,
    toggle: toggle
  }, restProps), _react.default.createElement(_reactstrap.DropdownToggle, _extends({
    className: toggleClassName,
    title: toggleText,
    "aria-label": toggleText
  }, dropdownToggleProps), dropdownToggleChildren), _react.default.createElement(_reactstrap.DropdownMenu, _extends({
    className: menuClassName
  }, dropdownMenuProps), children));
};
ActionMenu.propTypes = {
  toggleCallback: _propTypes.default.func,
  dropdownToggleClassNames: _propTypes.default.arrayOf(_propTypes.default.string),
  dropdownToggleChildren: _propTypes.default.oneOfType([_propTypes.default.arrayOf(_propTypes.default.node), _propTypes.default.node])
};
var _default = exports["default"] = (0, _react.memo)(ActionMenu);

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Badge/Badge.js":
/*!************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Badge/Badge.js ***!
  \************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.statuses = exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const statuses = exports.statuses = ['default', 'info', 'success', 'warning', 'danger', 'primary', 'secondary'];
const Badge = ({
  status = 'default',
  inverted = false,
  className = 'rounded-pill',
  message
}) => {
  if (!status) {
    return null;
  }
  const colourClass = inverted ? `text-bg-${status}--inverted` : `text-bg-${status}`;
  const compiledClassNames = (0, _classnames.default)(className, 'badge', `badge-${status}`, colourClass);
  return _react.default.createElement("span", {
    className: compiledClassNames
  }, message);
};
Badge.propTypes = {
  message: _propTypes.default.node,
  status: _propTypes.default.oneOf(statuses),
  className: _propTypes.default.string,
  inverted: _propTypes.default.bool
};
var _default = exports["default"] = (0, _react.memo)(Badge);

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Button/BackButton.js":
/*!******************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Button/BackButton.js ***!
  \******************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _Button = _interopRequireDefault(__webpack_require__(/*! components/Button/Button */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Button/Button.js"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const BackButton = ({
  className,
  noText = true,
  icon = 'left-open-big',
  children = _i18n.default._t('Admin.BACK', 'Back'),
  ...props
}) => _react.default.createElement(_Button.default, _extends({
  className: (0, _classnames.default)(className, 'back-button'),
  noText: noText,
  icon: icon
}, props), children);
BackButton.propTypes = _Button.default.propTypes;
var _default = exports["default"] = BackButton;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Button/Button.js":
/*!**************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Button/Button.js ***!
  \**************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const Button = ({
  icon,
  className,
  noText = false,
  children,
  ...props
}) => _react.default.createElement(_reactstrap.Button, _extends({
  className: (0, _classnames.default)(className, {
    'btn--no-text': noText
  }),
  "aria-label": noText ? children : undefined
}, props), icon && _react.default.createElement("span", {
  className: `btn__icon font-icon-${icon}`,
  "aria-hidden": "true"
}), noText ? undefined : children);
Button.propTypes = {
  ..._reactstrap.Button.propTypes,
  noText: _propTypes.default.bool,
  icon: _propTypes.default.string
};
Button.defaultProps = {
  ..._reactstrap.Button.defaultProps,
  noText: false
};
var _default = exports["default"] = Button;

/***/ }),

/***/ "./client/src/components/CheckboxField/CheckboxField.js":
/*!**************************************************************!*\
  !*** ./client/src/components/CheckboxField/CheckboxField.js ***!
  \**************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _FieldHolder = _interopRequireDefault(__webpack_require__(/*! components/FieldHolder/FieldHolder */ "./client/src/components/FieldHolder/FieldHolder.js"));
var _OptionField = _interopRequireDefault(__webpack_require__(/*! components/OptionsetField/OptionField */ "./client/src/components/OptionsetField/OptionField.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const Checkbox = props => _react.default.createElement(_OptionField.default, _extends({}, props, {
  type: "checkbox"
}));
exports.Component = Checkbox;
const CheckboxField = props => {
  const FieldHolder = (0, _FieldHolder.default)(Checkbox);
  return _react.default.createElement(FieldHolder, _extends({}, props, {
    hideLabels: true
  }));
};
var _default = exports["default"] = CheckboxField;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/CheckboxSetField/CheckboxSetField.js":
/*!**********************************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/CheckboxSetField/CheckboxSetField.js ***!
  \**********************************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _OptionField = _interopRequireDefault(__webpack_require__(/*! components/OptionsetField/OptionField */ "./client/src/components/OptionsetField/OptionField.js"));
var _FieldHolder = _interopRequireDefault(__webpack_require__(/*! components/FieldHolder/FieldHolder */ "./client/src/components/FieldHolder/FieldHolder.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const CheckboxSet = _props => {
  const defaultProps = {
    className: '',
    extraClass: '',
    value: []
  };
  const props = {
    ...defaultProps,
    ..._props
  };
  const getItemKey = (item, index) => `${props.id}-${item.value || `empty${index}`}`;
  const getValues = () => {
    let values = props.value;
    if (!Array.isArray(values)) {
      if (typeof values === 'string') {
        values = values.length ? [values] : [];
      }
      if (typeof values === 'number') {
        values = [values];
      }
    }
    if (values) {
      return values.map(value => `${value}`);
    }
    return [];
  };
  const handleChange = (event, field) => {
    if (typeof props.onChange === 'function') {
      const oldValue = getValues();
      const value = props.source.filter((item, index) => {
        if (getItemKey(item, index) === field.id) {
          return field.value === 1;
        }
        return oldValue.indexOf(`${item.value}`) > -1;
      }).map(item => `${item.value}`);
      props.onChange(event, {
        id: props.id,
        value
      });
    }
  };
  const getOptionProps = (item, index) => {
    const values = getValues();
    const key = getItemKey(item, index);
    return {
      key,
      id: key,
      name: props.name,
      className: props.itemClass,
      disabled: item.disabled || props.disabled,
      readOnly: props.readOnly,
      onChange: handleChange,
      value: values.indexOf(`${item.value}`) > -1,
      title: item.title,
      role: 'option',
      type: 'checkbox'
    };
  };
  if (!props.source) {
    return null;
  }
  return _react.default.createElement("div", {
    role: "listbox"
  }, props.source.map((item, index) => _react.default.createElement(_OptionField.default, _extends({}, getOptionProps(item, index), {
    hideLabels: true
  }))));
};
exports.Component = CheckboxSet;
CheckboxSet.propTypes = {
  className: _propTypes.default.string,
  extraClass: _propTypes.default.string,
  itemClass: _propTypes.default.string,
  id: _propTypes.default.string,
  name: _propTypes.default.string.isRequired,
  source: _propTypes.default.arrayOf(_propTypes.default.shape({
    value: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.number]),
    title: _propTypes.default.any,
    disabled: _propTypes.default.bool
  })),
  onChange: _propTypes.default.func,
  value: _propTypes.default.any,
  readOnly: _propTypes.default.bool,
  disabled: _propTypes.default.bool
};
const CheckboxSetField = props => {
  const FieldHolder = (0, _FieldHolder.default)(CheckboxSet);
  return _react.default.createElement(FieldHolder, props);
};
var _default = exports["default"] = CheckboxSetField;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/CompositeField/CompositeField.js":
/*!******************************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/CompositeField/CompositeField.js ***!
  \******************************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.getLegend = exports.getClassName = exports.defaultProps = exports["default"] = exports.Component = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _castStringToElement = _interopRequireDefault(__webpack_require__(/*! lib/castStringToElement */ "./client/src/lib/castStringToElement.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const defaultProps = exports.defaultProps = {
  className: '',
  extraClass: ''
};
const getLegend = data => {
  if (data.tag === 'fieldset' && data.legend) {
    return (0, _castStringToElement.default)('legend', data.legend);
  }
  return null;
};
exports.getLegend = getLegend;
const getClassName = ({
  className = defaultProps.className,
  extraClass = defaultProps.extraClass
} = defaultProps) => `${className} ${extraClass}`;
exports.getClassName = getClassName;
const CompositeField = _props => {
  const props = {
    ...defaultProps,
    ..._props
  };
  const legend = getLegend(props.data);
  const Tag = props.data.tag || 'div';
  const resolvedClassName = getClassName({
    className: props.className,
    extraClass: props.extraClass
  });
  return _react.default.createElement(Tag, {
    className: resolvedClassName
  }, legend, props.children);
};
exports.Component = CompositeField;
CompositeField.propTypes = {
  children: _propTypes.default.node,
  className: _propTypes.default.string,
  data: _propTypes.default.oneOfType([_propTypes.default.array, _propTypes.default.shape({
    tag: _propTypes.default.string,
    legend: _propTypes.default.string
  })]),
  extraClass: _propTypes.default.string
};
var _default = exports["default"] = CompositeField;

/***/ }),

/***/ "./client/src/components/DateField/DateField.js":
/*!******************************************************!*\
  !*** ./client/src/components/DateField/DateField.js ***!
  \******************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.triggerChange = exports.moment = exports.isMultiline = exports.hasNativeSupport = exports.handleChange = exports.getLocalisedValue = exports.getLang = exports.getInputProps = exports["default"] = exports.convertToLocalised = exports.convertToIso = exports.asHTML5 = exports.Component = void 0;
var _FieldHolder = _interopRequireDefault(__webpack_require__(/*! components/FieldHolder/FieldHolder */ "./client/src/components/FieldHolder/FieldHolder.js"));
var _moment = _interopRequireDefault(__webpack_require__(/*! moment */ "./node_modules/moment/moment.js"));
var _modernizr = _interopRequireDefault(__webpack_require__(/*! modernizr */ "./client/src/.modernizrrc"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _InputField = __webpack_require__(/*! ../InputField/InputField */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/InputField/InputField.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const localFormat = 'L';
const hasNativeSupport = props => props.modernizr.inputtypes.date;
exports.hasNativeSupport = hasNativeSupport;
const asHTML5 = (props, hasNativeSupportFn = hasNativeSupport) => props.data.html5 && hasNativeSupportFn(props);
exports.asHTML5 = asHTML5;
const getLang = (props, hasNativeSupportFn = hasNativeSupport) => {
  const lang = asHTML5(props, hasNativeSupportFn) ? props.isoLang : props.lang;
  return lang || (0, _moment.default)().locale();
};
exports.getLang = getLang;
const moment = (props, hasNativeSupportFn = hasNativeSupport, ...momentArgs) => {
  _moment.default.locale(getLang(props, hasNativeSupportFn));
  return (0, _moment.default)(...momentArgs);
};
exports.moment = moment;
const triggerChange = (props, event, value) => {
  props.onChange(event, {
    id: props.id,
    value
  });
};
exports.triggerChange = triggerChange;
const convertToIso = (props, localDate) => {
  let isoDate = '';
  if (localDate) {
    const dateObject = moment(props, hasNativeSupport, localDate, [localFormat, 'YYYY-MM-DD']);
    if (dateObject.isValid()) {
      isoDate = dateObject.format('YYYY-MM-DD');
    }
  }
  return isoDate;
};
exports.convertToIso = convertToIso;
const convertToLocalised = (props, isoDate) => {
  let localDate = '';
  if (isoDate) {
    const dateObject = moment(props, hasNativeSupport, isoDate);
    if (dateObject.isValid()) {
      localDate = dateObject.format(localFormat);
    }
  }
  return localDate;
};
exports.convertToLocalised = convertToLocalised;
const getLocalisedValue = (props, convertToLocalisedFn = convertToLocalised) => convertToLocalisedFn(props, props.value);
exports.getLocalisedValue = getLocalisedValue;
const isMultiline = () => false;
exports.isMultiline = isMultiline;
const handleChange = (props, event, asHTML5Fn = asHTML5, convertToIsoFn = convertToIso, triggerChangeFn = triggerChange) => {
  const enteredValue = event.target.value;
  let isoValue = '';
  if (asHTML5Fn(props)) {
    isoValue = enteredValue;
  } else {
    isoValue = convertToIsoFn(props, enteredValue);
  }
  if (typeof props.onChange === 'function') {
    triggerChangeFn(props, event, isoValue);
  }
};
exports.handleChange = handleChange;
const getInputProps = (props, asHTML5Fn = asHTML5, getLocalisedValueFn = getLocalisedValue) => {
  const resolvedHandleChange = (nextProps, event) => handleChange(nextProps, event, asHTML5Fn, convertToIso, triggerChange);
  const placeholder = _i18n.default.inject(_i18n.default._t('Admin.FormatExample', 'Example: {format}'), {
    format: moment(props, hasNativeSupport).endOf('month').format(localFormat)
  });
  const value = asHTML5Fn(props) ? props.value : getLocalisedValueFn(props);
  const type = asHTML5Fn(props) ? 'date' : 'text';
  const inputProps = (0, _InputField.getInputProps)(props, resolvedHandleChange);
  return {
    ...inputProps,
    type,
    value,
    placeholder
  };
};
exports.getInputProps = getInputProps;
const DateField = _props => {
  const defaultProps = {
    attributes: {},
    className: '',
    data: {},
    extraClass: '',
    modernizr: _modernizr.default,
    type: 'text',
    value: ''
  };
  const props = {
    ...defaultProps,
    ..._props
  };
  const inputProps = getInputProps(props);
  return (0, _InputField.render)(props, inputProps);
};
exports.Component = DateField;
DateField.propTypes = {
  lang: _propTypes.default.string,
  isoLang: _propTypes.default.string,
  modernizr: _propTypes.default.object,
  data: _propTypes.default.shape({
    html5: _propTypes.default.bool
  })
};
var _default = exports["default"] = (0, _FieldHolder.default)(DateField);

/***/ }),

/***/ "./client/src/components/DatetimeField/DatetimeField.js":
/*!**************************************************************!*\
  !*** ./client/src/components/DatetimeField/DatetimeField.js ***!
  \**************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
var _FieldHolder = _interopRequireDefault(__webpack_require__(/*! components/FieldHolder/FieldHolder */ "./client/src/components/FieldHolder/FieldHolder.js"));
var _moment = _interopRequireDefault(__webpack_require__(/*! moment */ "./node_modules/moment/moment.js"));
var _modernizr = _interopRequireDefault(__webpack_require__(/*! modernizr */ "./client/src/.modernizrrc"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _DateField = __webpack_require__(/*! ../DateField/DateField */ "./client/src/components/DateField/DateField.js");
var _InputField = __webpack_require__(/*! ../InputField/InputField */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/InputField/InputField.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const localFormat = 'L LT';
const dateOnlyLocalFormat = 'L';
const hasNativeSupport = props => props.modernizr.inputtypes['datetime-local'];
const asHTML5 = props => (0, _DateField.asHTML5)(props, hasNativeSupport);
const triggerChange = (props, event, value) => {
  if (/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)) {
    props.onChange(event, {
      id: props.id,
      value: `${value}:00`
    });
  } else {
    props.onChange(event, {
      id: props.id,
      value
    });
  }
};
const convertToLocalised = (props, isoTime) => {
  _moment.default.locale(props.lang);
  let localTime = '';
  if (isoTime) {
    const timeObject = (0, _DateField.moment)(props, hasNativeSupport, isoTime);
    if (timeObject.isValid()) {
      localTime = timeObject.format(localFormat);
    }
  }
  return localTime;
};
const convertToIso = (props, localTime) => {
  _moment.default.locale(props.lang);
  let isoTime = '';
  if (localTime) {
    const formats = [localFormat, dateOnlyLocalFormat, _moment.default.ISO_8601];
    const timeObject = (0, _DateField.moment)(props, hasNativeSupport, localTime, formats);
    if (timeObject.isValid()) {
      isoTime = timeObject.format('YYYY-MM-DDTHH:mm:ss');
    }
  }
  return isoTime;
};
const getLocalisedValue = props => (0, _DateField.getLocalisedValue)(props, convertToLocalised);
const handleChange = (props, event) => {
  (0, _DateField.handleChange)(props, event, asHTML5, convertToIso, triggerChange);
};
const getInputProps = props => {
  const placeholder = _i18n.default.inject(_i18n.default._t('Admin.FormatExample', 'Example: {format}'), {
    format: (0, _DateField.moment)(props, hasNativeSupport).endOf('month').format(localFormat)
  });
  const value = asHTML5(props) ? props.value : getLocalisedValue(props);
  const type = asHTML5(props) ? 'datetime-local' : 'text';
  const inputProps = (0, _InputField.getInputProps)(props, handleChange);
  return {
    ...inputProps,
    type,
    value,
    placeholder
  };
};
const DatetimeField = _props => {
  const defaultProps = {
    attributes: {},
    className: '',
    data: {},
    extraClass: '',
    modernizr: _modernizr.default,
    type: 'text',
    value: ''
  };
  const props = {
    ...defaultProps,
    ..._props
  };
  const inputProps = getInputProps(props);
  return (0, _InputField.render)(props, inputProps);
};
exports.Component = DatetimeField;
DatetimeField.propTypes = _DateField.Component.propTypes;
var _default = exports["default"] = (0, _FieldHolder.default)(DatetimeField);

/***/ }),

/***/ "./client/src/components/DependentCompositeField/DependentCompositeField.js":
/*!**********************************************************************************!*\
  !*** ./client/src/components/DependentCompositeField/DependentCompositeField.js ***!
  \**********************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _redux = __webpack_require__(/*! redux */ "./node_modules/redux/dist/cjs/redux.cjs");
var _reactRedux = __webpack_require__(/*! react-redux */ "./node_modules/react-redux/dist/cjs/index.js");
var _reduxForm = __webpack_require__(/*! redux-form */ "./node_modules/redux-form/es/index.js");
var _Loading = _interopRequireDefault(__webpack_require__(/*! components/Loading/Loading */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Loading/Loading.js"));
var _Backend = _interopRequireDefault(__webpack_require__(/*! lib/Backend */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/Backend.js"));
var _castStringToElement = _interopRequireDefault(__webpack_require__(/*! lib/castStringToElement */ "./client/src/lib/castStringToElement.js"));
var _getFormState = _interopRequireDefault(__webpack_require__(/*! lib/getFormState */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/getFormState.js"));
var toastsActions = _interopRequireWildcard(__webpack_require__(/*! state/toasts/ToastsActions */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/toasts/ToastsActions.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _debounce = _interopRequireDefault(__webpack_require__(/*! lodash/debounce */ "./node_modules/lodash/debounce.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const DependentCompositeField = ({
  actions,
  childrenSchema: initialChildrenSchema,
  className = '',
  data,
  extraClass = '',
  formFieldSchemaFunctions,
  formid,
  ...props
}) => {
  const Tag = data.tag || 'div';
  const [childrenSchema, setChildrenSchema] = (0, _react.useState)(initialChildrenSchema);
  const [loading, setLoading] = (0, _react.useState)(false);
  const reduxState = (0, _reactRedux.useSelector)(storedState => storedState);
  const effectDeps = initialChildrenSchema?.map(childField => [childField.name, childField.message?.rawValue]) ?? [];
  (0, _react.useEffect)(() => {
    if (!initialChildrenSchema) {
      return;
    }
    setChildrenSchema(oldSchema => {
      const newSchema = [];
      let hasChange = false;
      for (const initialChild of initialChildrenSchema) {
        const newChild = Object.assign({}, oldSchema.find(item => item.id === initialChild.id));
        if (newChild.message?.rawValue !== initialChild.message?.rawValue) {
          newChild.message = initialChild.message;
          hasChange = true;
        }
        newSchema.push(newChild);
      }
      return hasChange ? newSchema : oldSchema;
    });
  }, effectDeps);
  const handleChange = (0, _react.useCallback)((0, _debounce.default)((value, state, schema, allChildrenNames) => {
    setLoading(true);
    if (typeof schema.onChange === 'function') {
      schema.onChange(value);
    }
    const allValues = (0, _reduxForm.getFormValues)(formid, _getFormState.default)(state);
    const onlyNecessaryValues = Object.fromEntries(Object.entries(allValues).filter(([key]) => allChildrenNames.includes(key)));
    const body = {
      fieldName: schema.name,
      origValues: onlyNecessaryValues,
      newValue: value
    };
    const getNewFieldSchemaApi = _Backend.default.createEndpointFetcher({
      url: data.updateChildrenURL,
      payloadFormat: 'json'
    });
    getNewFieldSchemaApi(body).then(response => {
      if (!response.schema || !response.state) {
        actions.toasts.error(_i18n.default._t('DependentCompositeField.INVALID_RESPONSE', 'Invalid response when updating child fields'));
        setLoading(false);
        return;
      }
      const normalisedFields = formFieldSchemaFunctions.normalizeFields(response.schema, response.state);
      setChildrenSchema(normalisedFields);
      for (const fieldData of response.state.fields) {
        if (fieldData.value !== onlyNecessaryValues[fieldData.name]) {
          const valueAsNumber = Number(fieldData.value);
          if (Number.isInteger(valueAsNumber)) {
            fieldData.value = valueAsNumber;
          }
          props.meta.dispatch((0, _reduxForm.change)(formid, fieldData.name, fieldData.value));
        }
      }
      setLoading(false);
    }).catch(reason => {
      actions.toasts.error(_i18n.default._t('DependentCompositeField.FAILURE', 'Failed to update child fields'));
      setLoading(false);
      throw reason;
    });
  }, 300), []);
  const getLegend = () => {
    if (data.tag === 'fieldset' && data.legend) {
      return (0, _castStringToElement.default)('legend', data.legend);
    }
    return null;
  };
  const addOnChangeHookToSchema = schemaToUpdate => {
    const mutableChildrenSchema = [];
    const allChildrenNames = schemaToUpdate.map(field => field.name);
    for (const schema of schemaToUpdate) {
      const mutableSchema = {
        ...schema,
        onChange: value => handleChange(value, reduxState, schema, allChildrenNames)
      };
      mutableChildrenSchema.push(mutableSchema);
    }
    return mutableChildrenSchema;
  };
  const children = (0, _react.useMemo)(() => {
    if (!childrenSchema) {
      return null;
    }
    const mutableChildrenSchema = addOnChangeHookToSchema(childrenSchema);
    return formFieldSchemaFunctions.mapFieldsToComponents(mutableChildrenSchema);
  }, [childrenSchema]);
  return _react.default.createElement(Tag, {
    className: `dependent-composite-field__container ${className} ${extraClass}`
  }, getLegend(), children, loading && _react.default.createElement(_Loading.default, null));
};
exports.Component = DependentCompositeField;
DependentCompositeField.propTypes = {
  data: _propTypes.default.oneOfType([_propTypes.default.array, _propTypes.default.shape({
    tag: _propTypes.default.string,
    legend: _propTypes.default.string
  })]).isRequired,
  extraClass: _propTypes.default.string,
  childrenSchema: _propTypes.default.array.isRequired,
  formFieldSchemaFunctions: _propTypes.default.shape({
    mapFieldsToComponents: _propTypes.default.func.isRequired,
    normalizeFields: _propTypes.default.func.isRequired
  }).isRequired
};
const mapDispatchToProps = dispatch => ({
  actions: {
    toasts: (0, _redux.bindActionCreators)(toastsActions, dispatch)
  }
});
var _default = exports["default"] = (0, _redux.compose)((0, _reactRedux.connect)(null, mapDispatchToProps))(DependentCompositeField);

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/FieldGroup/FieldGroup.js":
/*!**********************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/FieldGroup/FieldGroup.js ***!
  \**********************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.getClassName = exports.defaultProps = exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _CompositeField = _interopRequireWildcard(__webpack_require__(/*! components/CompositeField/CompositeField */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/CompositeField/CompositeField.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const defaultProps = exports.defaultProps = {
  ..._CompositeField.defaultProps,
  smallholder: true
};
const getClassName = (_props = {}) => {
  const props = {
    ...defaultProps,
    ..._props
  };
  return (0, _classnames.default)('field-group-component', {
    'field-group-component__small-holder': props.smallholder
  }, (0, _CompositeField.getClassName)(props));
};
exports.getClassName = getClassName;
const FieldGroup = _props => {
  const props = {
    ...defaultProps,
    ..._props
  };
  return _react.default.createElement(_CompositeField.default, _extends({}, props, {
    className: getClassName(props),
    extraClass: ""
  }));
};
FieldGroup.propTypes = {
  ..._CompositeField.default.propTypes,
  smallholder: _propTypes.default.bool
};
var _default = exports["default"] = FieldGroup;

/***/ }),

/***/ "./client/src/components/FieldHolder/FieldHolder.js":
/*!**********************************************************!*\
  !*** ./client/src/components/FieldHolder/FieldHolder.js ***!
  \**********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _castStringToElement = _interopRequireDefault(__webpack_require__(/*! lib/castStringToElement */ "./client/src/lib/castStringToElement.js"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _Tip = _interopRequireWildcard(__webpack_require__(/*! components/Tip/Tip */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Tip/Tip.js"));
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function fieldHolder(Field) {
  const FieldHolder = _props => {
    const defaultProps = {
      className: '',
      extraClass: '',
      leftTitle: null,
      rightTitle: null,
      title: '',
      description: null,
      hideLabels: false,
      noHolder: false,
      message: null,
      data: {}
    };
    const props = {
      ...defaultProps,
      ..._props
    };
    const getMessage = () => {
      let message = null;
      if (props.message && props.message.value) {
        message = props.message;
      }
      const meta = props.meta;
      if (meta && meta.error && meta.touched && (!message || meta.dirty)) {
        message = meta.error;
      }
      return message;
    };
    const getHolderProps = () => ({
      className: (0, _classnames.default)({
        field: true,
        [props.extraClass]: true,
        readonly: props.readOnly,
        'form-group': true
      }),
      id: props.holderId
    });
    const renderMessage = () => {
      const message = getMessage();
      if (!message) {
        return null;
      }
      const classNames = (0, _classnames.default)(['form__field-message', `form__field-message--${message.type}`]);
      const body = (0, _castStringToElement.default)('div', message.value);
      return _react.default.createElement("div", {
        className: classNames
      }, body);
    };
    const renderLeftTitle = () => {
      const labelText = props.leftTitle ? props.leftTitle : props.title;
      if (!labelText || props.hideLabels) {
        return null;
      }
      return (0, _castStringToElement.default)(_reactstrap.Label, labelText, {
        className: 'form__field-label',
        for: props.id
      });
    };
    const renderRightTitle = () => {
      if (!props.rightTitle || props.hideLabels) {
        return null;
      }
      return (0, _castStringToElement.default)(_reactstrap.Label, props.rightTitle, {
        className: 'form__field-label',
        for: props.id
      });
    };
    const renderField = () => {
      const hasMessage = Boolean(getMessage());
      const fieldProps = {
        ...props,
        extraClass: (0, _classnames.default)(props.extraClass, {
          'is-invalid': hasMessage
        })
      };
      const field = _react.default.createElement(Field, fieldProps);
      let prefix = props.data && props.data.prefix ? props.data.prefix : '';
      let suffix = props.data && props.data.suffix ? props.data.suffix : '';
      if (!prefix && !suffix) {
        return field;
      }
      if (prefix !== '' && typeof prefix === 'string') {
        prefix = _react.default.createElement(_reactstrap.InputGroupText, null, prefix);
      }
      if (suffix !== '' && typeof suffix === 'string') {
        suffix = _react.default.createElement(_reactstrap.InputGroupText, null, suffix);
      }
      return _react.default.createElement(_reactstrap.InputGroup, null, prefix, field, suffix);
    };
    const renderTitleTip = () => {
      if (!props.id || !props.titleTip || !props.titleTip.content) {
        return null;
      }
      return _react.default.createElement(_Tip.default, {
        id: `FieldHolder-${props.id}-titleTip`,
        content: props.titleTip.content,
        fieldTitle: props.title,
        type: _Tip.TIP_TYPES.TITLE,
        icon: "menu-help"
      });
    };
    const renderDescription = () => {
      if (props.description === null) {
        return null;
      }
      return (0, _castStringToElement.default)('div', props.description, {
        className: 'form__field-description'
      });
    };
    if (props.noHolder) {
      return renderField();
    }
    return _react.default.createElement(_reactstrap.FormGroup, getHolderProps(), renderLeftTitle(), renderTitleTip(), _react.default.createElement("div", {
      className: "form__field-holder"
    }, renderField(), renderMessage(), renderDescription()), renderRightTitle());
  };
  FieldHolder.propTypes = {
    leftTitle: _propTypes.default.any,
    rightTitle: _propTypes.default.any,
    title: _propTypes.default.any,
    extraClass: _propTypes.default.string,
    holderId: _propTypes.default.string,
    id: _propTypes.default.string,
    name: _propTypes.default.string,
    description: _propTypes.default.any,
    hideLabels: _propTypes.default.bool,
    message: _propTypes.default.shape({
      extraClass: _propTypes.default.string,
      value: _propTypes.default.any,
      type: _propTypes.default.string
    }),
    data: _propTypes.default.oneOfType([_propTypes.default.array, _propTypes.default.shape({
      prefix: _propTypes.default.string,
      suffix: _propTypes.default.string
    })]),
    titleTip: _propTypes.default.shape(_Tip.tipShape)
  };
  return FieldHolder;
}
var _default = exports["default"] = fieldHolder;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Focusedzone/Focusedzone.js":
/*!************************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Focusedzone/Focusedzone.js ***!
  \************************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const Focusedzone = ({
  children,
  className = '',
  onClickOut,
  passBackContainer = () => {}
}) => {
  const containerRef = (0, _react.useRef)(null);
  const wasClicked = (0, _react.useRef)(false);
  const handleElementClick = () => {
    wasClicked.current = true;
  };
  const handleDocumentClick = evt => {
    if (!wasClicked.current) {
      onClickOut(evt);
    }
    wasClicked.current = false;
  };
  const setRefs = element => {
    containerRef.current = element;
    if (typeof passBackContainer === 'function') {
      passBackContainer(element);
    }
  };
  (0, _react.useEffect)(() => {
    const element = containerRef.current;
    if (element) {
      element.addEventListener('click', handleElementClick);
      document.addEventListener('click', handleDocumentClick);
    }
    return () => {
      if (element) {
        element.removeEventListener('click', handleElementClick);
      }
      document.removeEventListener('click', handleDocumentClick);
    };
  }, [onClickOut]);
  return _react.default.createElement("div", {
    className: className,
    ref: setRefs
  }, children);
};
Focusedzone.propTypes = {
  children: _propTypes.default.any,
  className: _propTypes.default.string,
  onClickOut: _propTypes.default.func.isRequired,
  passBackContainer: _propTypes.default.func
};
var _default = exports["default"] = Focusedzone;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Form/Form.js":
/*!**********************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Form/Form.js ***!
  \**********************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _FormAlert = _interopRequireDefault(__webpack_require__(/*! components/FormAlert/FormAlert */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/FormAlert/FormAlert.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const Form = ({
  autoFocus,
  setDOM = () => null,
  valid,
  actions,
  fieldHolder,
  actionHolder = {
    className: 'btn-toolbar'
  },
  afterMessages,
  attributes,
  fields,
  handleSubmit,
  mapActionsToComponents,
  mapFieldsToComponents,
  messages,
  formTag: FormTag = 'form',
  FormAlertComponent = _FormAlert.default
}) => {
  const formRef = (0, _react.useRef)(null);
  (0, _react.useEffect)(() => {
    if (!autoFocus) {
      return;
    }
    if (formRef.current) {
      const input = formRef.current.querySelector('input:not([type=hidden]), select, textarea');
      if (input) {
        input.focus();
        if (input.select) {
          input.select();
        }
      }
    }
  }, []);
  const renderMessages = () => {
    if (Array.isArray(messages)) {
      return messages.map((message, index) => _react.default.createElement(FormAlertComponent, _extends({
        key: index,
        className: !index ? 'message-box--panel-top' : ''
      }, message)));
    }
    return null;
  };
  const handleSubmitForm = (event, ...args) => {
    event.stopPropagation();
    handleSubmit(event, ...args);
  };
  const validForm = valid !== false;
  const fieldsContent = mapFieldsToComponents(fields);
  const actionsContent = mapActionsToComponents(actions);
  const messagesContent = renderMessages();
  const className = ['form'];
  if (validForm === false) {
    className.push('form--invalid');
  }
  if (attributes && attributes.className) {
    className.push(attributes.className);
  }
  const formProps = {
    ...attributes,
    onSubmit: handleSubmitForm,
    className: className.join(' ')
  };
  return _react.default.createElement(FormTag, _extends({}, formProps, {
    ref: formEl => {
      formRef.current = formEl;
      setDOM(formEl);
    },
    role: "form"
  }), fieldsContent && _react.default.createElement("fieldset", fieldHolder, messagesContent, afterMessages, fieldsContent), actionsContent && actionsContent.length ? _react.default.createElement("div", actionHolder, actionsContent) : null);
};
exports.Component = Form;
Form.propTypes = {
  autoFocus: _propTypes.default.bool,
  setDOM: _propTypes.default.func,
  valid: _propTypes.default.bool,
  actions: _propTypes.default.array,
  fieldHolder: _propTypes.default.shape({
    className: _propTypes.default.string
  }),
  actionHolder: _propTypes.default.shape({
    className: _propTypes.default.string
  }),
  extraClass: _propTypes.default.string,
  afterMessages: _propTypes.default.node,
  attributes: _propTypes.default.shape({
    action: _propTypes.default.string.isRequired,
    className: _propTypes.default.string,
    encType: _propTypes.default.string,
    id: _propTypes.default.string,
    method: _propTypes.default.string.isRequired
  }),
  fields: _propTypes.default.array.isRequired,
  handleSubmit: _propTypes.default.func,
  mapActionsToComponents: _propTypes.default.func.isRequired,
  mapFieldsToComponents: _propTypes.default.func.isRequired,
  messages: _propTypes.default.arrayOf(_propTypes.default.shape({
    extraClass: _propTypes.default.string,
    value: _propTypes.default.any,
    type: _propTypes.default.string
  })),
  formTag: _propTypes.default.oneOfType([_propTypes.default.func, _propTypes.default.string]),
  FormAlertComponent: _propTypes.default.oneOfType([_propTypes.default.object, _propTypes.default.func])
};
var _default = exports["default"] = Form;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Form/FormConstants.js":
/*!*******************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Form/FormConstants.js ***!
  \*******************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _default = exports["default"] = {
  CSRF_HEADER: 'X-SecurityID'
};

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/FormAction/FormAction.js":
/*!**********************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/FormAction/FormAction.js ***!
  \**********************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _castStringToElement = _interopRequireDefault(__webpack_require__(/*! lib/castStringToElement */ "./client/src/lib/castStringToElement.js"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const FormAction = _props => {
  const defaultProps = {
    title: '',
    icon: '',
    extraClass: '',
    attributes: {},
    data: {},
    disabled: false,
    readOnly: false
  };
  const props = {
    ...defaultProps,
    ..._props
  };
  const isDisabled = () => props.disabled || props.readOnly;
  const isPrimary = () => props.name === 'action_save' || !!props.extraClass.split(' ').find(className => className === 'ss-ui-action-constructive');
  const getButtonStyle = () => {
    if (typeof props.data.buttonStyle !== 'undefined') {
      return props.data.buttonStyle;
    }
    if (typeof props.buttonStyle !== 'undefined') {
      return props.buttonStyle;
    }
    if (props.extraClass.split(' ').find(className => className.indexOf('btn-') > -1)) {
      return null;
    }
    if (isPrimary()) {
      return 'primary';
    }
    return 'secondary';
  };
  const getButtonClasses = () => {
    const buttonClasses = {
      btn: true,
      'btn--no-text': typeof props.title !== 'string',
      'btn--loading': props.loading,
      disabled: isDisabled()
    };
    const style = getButtonStyle();
    if (style) {
      buttonClasses[`btn-${style}`] = true;
    }
    if (typeof props.extraClass === 'string') {
      buttonClasses[props.extraClass] = true;
    }
    return (0, _classnames.default)(buttonClasses);
  };
  const handleClick = event => {
    if (typeof props.onClick === 'function') {
      props.onClick(event, props.name || props.id);
    }
  };
  const getButtonProps = () => {
    const buttonAttributes = typeof props.attributes === 'undefined' ? {} : props.attributes;
    return {
      ...buttonAttributes,
      id: props.id,
      name: props.name,
      className: getButtonClasses(),
      disabled: isDisabled(),
      onClick: handleClick
    };
  };
  const getIcon = () => props.icon || props.data.icon || null;
  const getLoadingIcon = () => {
    if (props.loading) {
      return _react.default.createElement("div", {
        className: "btn__loading-icon"
      }, _react.default.createElement("span", {
        className: "btn__circle btn__circle--1"
      }), _react.default.createElement("span", {
        className: "btn__circle btn__circle--2"
      }), _react.default.createElement("span", {
        className: "btn__circle btn__circle--3"
      }));
    }
    return null;
  };
  const iconName = getIcon();
  return _react.default.createElement("button", getButtonProps(), iconName && _react.default.createElement("span", {
    className: `font-icon-${iconName} btn__icon`,
    "aria-hidden": "true"
  }), getLoadingIcon(), (0, _castStringToElement.default)('span', props.title, {
    className: 'btn__title'
  }));
};
FormAction.propTypes = {
  id: _propTypes.default.string,
  name: _propTypes.default.string,
  onClick: _propTypes.default.func,
  title: _propTypes.default.string,
  type: _propTypes.default.string,
  loading: _propTypes.default.bool,
  icon: _propTypes.default.string,
  disabled: _propTypes.default.bool,
  readOnly: _propTypes.default.bool,
  data: _propTypes.default.oneOfType([_propTypes.default.array, _propTypes.default.shape({
    buttonStyle: _propTypes.default.string
  })]),
  extraClass: _propTypes.default.string,
  attributes: _propTypes.default.object
};
var _default = exports["default"] = FormAction;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/FormAlert/FormAlert.js":
/*!********************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/FormAlert/FormAlert.js ***!
  \********************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _castStringToElement = _interopRequireDefault(__webpack_require__(/*! lib/castStringToElement */ "./client/src/lib/castStringToElement.js"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const FormAlert = ({
  extraClass = '',
  className = '',
  type,
  value,
  onClosed,
  closeLabel,
  visible
}) => {
  const [isVisible, setIsVisible] = (0, _react.useState)(true);
  const getMessageStyle = () => {
    switch (type) {
      case 'good':
      case 'success':
        return 'success';
      case 'info':
        return 'info';
      case 'warn':
      case 'warning':
        return 'warning';
      default:
        return 'danger';
    }
  };
  const handleClosed = () => {
    if (typeof onClosed === 'function') {
      onClosed();
    } else {
      setIsVisible(false);
    }
  };
  const getMessageProps = () => {
    const typeValue = type || 'no-type';
    return {
      className: (0, _classnames.default)(['message-box', `message-box--${typeValue}`, className, extraClass]),
      color: getMessageStyle(),
      toggle: closeLabel ? handleClosed : null,
      isOpen: closeLabel ? isVisible : true
    };
  };
  if (typeof visible !== 'boolean' && isVisible || visible) {
    const body = (0, _castStringToElement.default)('div', value);
    if (body) {
      return _react.default.createElement(_reactstrap.Alert, getMessageProps(), body);
    }
  }
  return null;
};
FormAlert.propTypes = {
  extraClass: _propTypes.default.string,
  value: _propTypes.default.any,
  type: _propTypes.default.string,
  onClosed: _propTypes.default.func,
  closeLabel: _propTypes.default.string,
  visible: _propTypes.default.bool,
  className: _propTypes.default.string
};
var _default = exports["default"] = FormAlert;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/FormBuilder/FormBuilder.js":
/*!************************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/FormBuilder/FormBuilder.js ***!
  \************************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.schemaPropType = exports["default"] = exports.basePropTypes = exports.Component = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _merge = _interopRequireDefault(__webpack_require__(/*! merge */ "./node_modules/merge/lib/src/index.js"));
var _schemaFieldValues = _interopRequireWildcard(__webpack_require__(/*! lib/schemaFieldValues */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/schemaFieldValues.js"));
var _createErrorBlock = __webpack_require__(/*! lib/createErrorBlock */ "./client/src/lib/createErrorBlock.js");
var _Backend = _interopRequireDefault(__webpack_require__(/*! lib/Backend */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/Backend.js"));
var _Injector = __webpack_require__(/*! lib/Injector */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/Injector.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const normalizeFields = (fields, state) => fields.map(field => {
  const fieldState = state && state.fields ? state.fields.find(item => item.id === field.id) : {};
  const data = _merge.default.recursive(true, (0, _schemaFieldValues.schemaMerge)(field, fieldState), {
    schemaComponent: fieldState && fieldState.component ? fieldState.component : field.component
  });
  if (field.children) {
    data.children = normalizeFields(field.children, state);
  }
  return data;
});
const FormBuilder = (props, context) => {
  const {
    schema,
    baseFormComponent: BaseFormComponent,
    form,
    afterMessages,
    asyncValidate,
    fieldHolder,
    actionHolder,
    onAction,
    onAutofill,
    onSubmit,
    onSubmitFail,
    onSubmitSuccess,
    shouldAsyncValidate,
    touchOnBlur,
    touchOnChange,
    persistentSubmitErrors,
    autoFocus = false,
    responseRequestedSchema = ['auto'],
    formTag,
    submitting,
    identifier,
    validate,
    values
  } = props;
  const latestRef = (0, _react.useRef)({
    props,
    context
  });
  latestRef.current = {
    props,
    context
  };
  const [submittingAction, setSubmittingAction] = (0, _react.useState)(null);
  const formDOMRef = (0, _react.useRef)(null);
  const schemaStructure = schema.schema;
  const submitApi = (0, _react.useMemo)(() => _Backend.default.createEndpointFetcher({
    url: schemaStructure.attributes.action,
    method: schemaStructure.attributes.method
  }), [schemaStructure.attributes]);
  const getComponentForDataType = (0, _react.useCallback)((dataType, name) => {
    const {
      injector: latestInjector
    } = latestRef.current.context;
    const {
      identifier: latestIdentifier
    } = latestRef.current.props;
    const get = type => latestInjector.get(type, `${latestIdentifier}.${name}`);
    switch (dataType) {
      case 'Integer':
      case 'Decimal':
        return get('NumberField');
      case 'String':
      case 'Text':
        return get('TextField');
      case 'Date':
        return get('DateField');
      case 'Time':
        return get('TimeField');
      case 'Datetime':
        return get('DatetimeField');
      case 'Hidden':
        return get('HiddenField');
      case 'SingleSelect':
        return get('SingleSelectField');
      case 'Custom':
        return get('GridField');
      case 'Structural':
        return get('CompositeField');
      case 'Boolean':
        return get('CheckboxField');
      case 'MultiSelect':
        return get('CheckboxSetField');
      default:
        return null;
    }
  }, []);
  const getComponent = (0, _react.useCallback)(({
    name,
    schemaComponent,
    schemaType
  }) => {
    const latestProps = latestRef.current.props;
    const {
      injector: latestInjector
    } = latestRef.current.context;
    const {
      identifier: latestIdentifier
    } = latestProps;
    if (latestProps.getCustomFields) {
      const component = latestProps.getCustomFields(schemaType, `${latestIdentifier}.${name}`);
      if (component) {
        return component;
      }
    }
    if (schemaComponent !== null) {
      return latestInjector.get(schemaComponent, `${latestIdentifier}.${name}`);
    }
    return getComponentForDataType(schemaType, name);
  }, []);
  const buildComponent = (0, _react.useCallback)(componentProps => {
    const inputProps = componentProps.input || {};
    const propsForComponent = {
      ...componentProps,
      ...componentProps.input,
      onChange: inputProps.onChange ? (event, payload) => {
        inputProps.onChange(payload ? payload.value : event);
      } : null
    };
    delete propsForComponent.input;
    const SchemaComponent = getComponent(propsForComponent);
    if (SchemaComponent === null) {
      return null;
    } else if (propsForComponent.schemaComponent !== null && SchemaComponent === undefined) {
      throw Error(`Component not found in injector: ${propsForComponent.schemaComponent}`);
    }
    const latestProps = latestRef.current.props;
    if (typeof latestProps.createFn === 'function') {
      return latestProps.createFn(SchemaComponent, propsForComponent);
    }
    return _react.default.createElement(SchemaComponent, _extends({
      key: propsForComponent.id
    }, propsForComponent));
  }, []);
  const mapFieldsToComponents = (0, _react.useCallback)(fields => {
    const latestProps = latestRef.current.props;
    const ScopedFieldComponent = latestProps.baseFieldComponent;
    return fields.map(field => {
      let componentProps = field;
      if (field.schemaType === 'StructuralCustom') {
        componentProps = Object.assign({}, field, {
          children: null,
          childrenSchema: field.children,
          formFieldSchemaFunctions: {
            mapFieldsToComponents,
            normalizeFields
          }
        });
      } else if (field.children) {
        componentProps = Object.assign({}, field, {
          children: mapFieldsToComponents(field.children)
        });
      }
      componentProps = Object.assign({
        onAutofill,
        formid: form
      }, componentProps);
      if (field.schemaType === 'Structural' || field.readOnly === true) {
        return buildComponent(componentProps);
      }
      return _react.default.createElement(ScopedFieldComponent, _extends({
        key: componentProps.id
      }, componentProps, {
        component: buildComponent
      }));
    });
  }, []);
  const handleAction = event => {
    if (typeof onAction === 'function') {
      onAction(event, values);
    }
    if (!event.isPropagationStopped()) {
      setSubmittingAction(event.currentTarget.name);
    }
  };
  const handleSubmit = data => {
    let action = '';
    if (submittingAction) {
      action = submittingAction;
    } else if (schema.schema.actions[0]) {
      action = schema.schema.actions[0].name;
    }
    const dataWithAction = Object.assign({}, data, action ? {
      [action]: 1
    } : {});
    const requestedSchema = responseRequestedSchema.join();
    const headers = {
      'X-Formschema-Request': requestedSchema,
      'X-Requested-With': 'XMLHttpRequest'
    };
    const submitFn = customData => submitApi(customData || dataWithAction, headers).then(formSchema => {
      setSubmittingAction(null);
      return formSchema;
    }).catch(reason => {
      setSubmittingAction(null);
      throw reason;
    });
    if (typeof onSubmit === 'function') {
      return onSubmit(dataWithAction, action, submitFn);
    }
    return submitFn();
  };
  const mapActionsToComponents = actions => actions.map(action => {
    const componentProps = Object.assign({}, action);
    if (action.children) {
      componentProps.children = mapActionsToComponents(action.children);
    } else {
      componentProps.onClick = handleAction;
      if (submitting && submittingAction === action.name) {
        componentProps.loading = true;
      }
    }
    return buildComponent(componentProps);
  });
  const validateForm = valuesParam => {
    if (typeof validate === 'function') {
      return validate(valuesParam);
    }
    const sData = schema && schema.schema;
    if (!sData) {
      return {};
    }
    const validationMiddleware = context.injector.validate(identifier);
    let middlewareValidationResult = {};
    if (validationMiddleware) {
      middlewareValidationResult = validationMiddleware(valuesParam, schema.schema) || {};
    }
    return (0, _createErrorBlock.createErrorBlock)(middlewareValidationResult);
  };
  const schemaData = schema.schema;
  const schemaState = schema.state;
  const normalizedFields = (0, _react.useMemo)(() => normalizeFields(schemaData.fields, schemaState), [schemaData.fields, schemaState]);
  const normalizedActions = (0, _react.useMemo)(() => normalizeFields(schemaData.actions, schemaState), [schemaData.actions, schemaState]);
  const initialValues = (0, _react.useMemo)(() => (0, _schemaFieldValues.default)(schemaData, schemaState), [schemaData, schemaState]);
  const attributes = (0, _react.useMemo)(() => {
    const attrs = {
      ...schemaData.attributes,
      className: schemaData.attributes.class,
      encType: schemaData.attributes.enctype,
      noValidate: true
    };
    delete attrs.class;
    delete attrs.enctype;
    return attrs;
  }, [schemaData.attributes]);
  const formProps = {
    form,
    afterMessages,
    fields: normalizedFields,
    fieldHolder,
    actions: normalizedActions,
    actionHolder,
    attributes,
    data: schemaData.data,
    initialValues,
    onSubmit: handleSubmit,
    valid: schemaState && schemaState.valid,
    messages: schemaState && Array.isArray(schemaState.messages) ? schemaState.messages : [],
    mapActionsToComponents,
    mapFieldsToComponents,
    asyncValidate,
    onSubmitFail,
    onSubmitSuccess,
    shouldAsyncValidate,
    touchOnBlur,
    touchOnChange,
    persistentSubmitErrors,
    validate: validateForm,
    autoFocus,
    setDOM: formDOM => {
      formDOMRef.current = formDOM;
    },
    formTag
  };
  return _react.default.createElement(BaseFormComponent, formProps);
};
exports.Component = FormBuilder;
const schemaPropType = exports.schemaPropType = _propTypes.default.shape({
  id: _propTypes.default.string,
  schema: _propTypes.default.shape({
    attributes: _propTypes.default.shape({
      class: _propTypes.default.string,
      enctype: _propTypes.default.string
    }),
    fields: _propTypes.default.array.isRequired
  }),
  state: _propTypes.default.shape({
    fields: _propTypes.default.array
  }),
  loading: _propTypes.default.bool,
  stateOverride: _propTypes.default.shape({
    fields: _propTypes.default.array
  })
});
const basePropTypes = exports.basePropTypes = {
  createFn: _propTypes.default.func,
  onSubmit: _propTypes.default.func,
  onAction: _propTypes.default.func,
  asyncValidate: _propTypes.default.func,
  onSubmitFail: _propTypes.default.func,
  onSubmitSuccess: _propTypes.default.func,
  shouldAsyncValidate: _propTypes.default.func,
  touchOnBlur: _propTypes.default.bool,
  touchOnChange: _propTypes.default.bool,
  persistentSubmitErrors: _propTypes.default.bool,
  validate: _propTypes.default.func,
  values: _propTypes.default.object,
  submitting: _propTypes.default.bool,
  baseFormComponent: _propTypes.default.elementType.isRequired,
  baseFieldComponent: _propTypes.default.elementType.isRequired,
  getCustomFields: _propTypes.default.func,
  responseRequestedSchema: _propTypes.default.arrayOf(_propTypes.default.oneOf(['schema', 'state', 'errors', 'auto'])),
  identifier(props, propName, componentName) {
    if (!/^[A-Za-z0-9_.]+$/.test(props[propName])) {
      return new Error(`
        Invalid identifier supplied to ${componentName}. Must be a set of
        dot-separated alphanumeric strings.
      `);
    }
    return null;
  }
};
FormBuilder.propTypes = Object.assign({}, basePropTypes, {
  form: _propTypes.default.string.isRequired,
  schema: schemaPropType.isRequired,
  autoFocus: _propTypes.default.bool
});
var _default = exports["default"] = (0, _Injector.withInjector)(FormBuilder);

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/FormBuilderModal/FormBuilderModal.js":
/*!**********************************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/FormBuilderModal/FormBuilderModal.js ***!
  \**********************************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _FormBuilderLoader = _interopRequireDefault(__webpack_require__(/*! containers/FormBuilderLoader/FormBuilderLoader */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/containers/FormBuilderLoader/FormBuilderLoader.js"));
var _castStringToElement = _interopRequireDefault(__webpack_require__(/*! lib/castStringToElement */ "./client/src/lib/castStringToElement.js"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _Modal = _interopRequireDefault(__webpack_require__(/*! components/Modal/Modal */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Modal/Modal.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const noop = () => null;
const FormBuilderModal = ({
  children,
  FormBuilderLoaderComponent = _FormBuilderLoader.default,
  onLoadingError = noop,
  onSubmit,
  responseClassBad = 'alert alert-danger',
  responseClassGood = 'alert alert-success',
  showErrorMessage = false,
  autoFocus,
  bodyClassName,
  identifier,
  onAction,
  schemaUrl,
  className,
  isOpen,
  modalClassName = 'form-builder-modal',
  ModalComponent,
  ModalHeaderComponent,
  onClosed,
  showCloseButton,
  size,
  title
}) => {
  const [response, setResponse] = (0, _react.useState)(null);
  const [error, setError] = (0, _react.useState)(null);
  const handleLoadingError = schema => {
    const providesOnLoadingError = onLoadingError !== noop;
    if (showErrorMessage || !providesOnLoadingError) {
      const errorResponse = schema.errors && schema.errors[0];
      setResponse(errorResponse.value);
      setError(true);
    }
    if (providesOnLoadingError) {
      onLoadingError(schema);
    }
  };
  const handleHide = () => {
    setResponse(null);
    setError(false);
    if (typeof onClosed === 'function') {
      onClosed();
    }
  };
  const handleSubmit = (data, action, submitFn) => {
    setResponse(null);
    setError(false);
    let promise = null;
    if (typeof onSubmit === 'function') {
      promise = onSubmit(data, action, submitFn);
    } else {
      promise = submitFn();
    }
    if (promise) {
      promise.then(successResponse => {
        if (successResponse) {
          setResponse(successResponse.message);
          setError(false);
        }
        return successResponse;
      }).catch(errorPromise => {
        errorPromise.then(errorText => {
          setResponse(errorText);
          setError(true);
        });
      });
    } else {
      throw new Error('Promise was not returned for submitting');
    }
    return promise;
  };
  const modalProps = {
    className,
    isOpen,
    modalClassName,
    ModalComponent,
    ModalHeaderComponent,
    onClosed: handleHide,
    showCloseButton,
    size,
    title
  };
  const formBuilderLoaderProps = {
    actionHolder: {
      className: 'modal-footer'
    },
    autoFocus,
    bodyClassName,
    fieldHolder: {
      className: (0, _classnames.default)('modal-body', bodyClassName)
    },
    identifier,
    onAction,
    onLoadingError: handleLoadingError,
    onSubmit: handleSubmit,
    schemaUrl
  };
  return _react.default.createElement(_Modal.default, modalProps, response && _react.default.createElement("div", {
    className: error ? responseClassBad : responseClassGood
  }, (0, _castStringToElement.default)('span', {
    html: response
  })), schemaUrl && _react.default.createElement(FormBuilderLoaderComponent, formBuilderLoaderProps), children);
};
FormBuilderModal.propTypes = {
  autoFocus: _propTypes.default.bool,
  bodyClassName: _propTypes.default.string,
  schemaUrl: _propTypes.default.string,
  onSubmit: _propTypes.default.func,
  onAction: _propTypes.default.func,
  responseClassGood: _propTypes.default.string,
  responseClassBad: _propTypes.default.string,
  identifier: _propTypes.default.string,
  showErrorMessage: _propTypes.default.bool,
  onLoadingError: _propTypes.default.func,
  FormBuilderLoaderComponent: _propTypes.default.oneOfType([_propTypes.default.object, _propTypes.default.func]),
  ..._Modal.default.propTypes
};
var _default = exports["default"] = FormBuilderModal;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/GridField/GridField.js":
/*!********************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/GridField/GridField.js ***!
  \********************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _redux = __webpack_require__(/*! redux */ "./node_modules/redux/dist/cjs/redux.cjs");
var _reactRedux = __webpack_require__(/*! react-redux */ "./node_modules/react-redux/dist/cjs/index.js");
var _FormConstants = _interopRequireDefault(__webpack_require__(/*! components/Form/FormConstants */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Form/FormConstants.js"));
var actionsImport = _interopRequireWildcard(__webpack_require__(/*! state/records/RecordsActions */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/records/RecordsActions.js"));
var _castStringToElement = _interopRequireDefault(__webpack_require__(/*! lib/castStringToElement */ "./client/src/lib/castStringToElement.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _GridFieldTable = _interopRequireDefault(__webpack_require__(/*! ./GridFieldTable */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/GridField/GridFieldTable.js"));
var _GridFieldHeader = _interopRequireDefault(__webpack_require__(/*! ./GridFieldHeader */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/GridField/GridFieldHeader.js"));
var _GridFieldHeaderCell = _interopRequireDefault(__webpack_require__(/*! ./GridFieldHeaderCell */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/GridField/GridFieldHeaderCell.js"));
var _GridFieldRow = _interopRequireDefault(__webpack_require__(/*! ./GridFieldRow */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/GridField/GridFieldRow.js"));
var _GridFieldCell = _interopRequireDefault(__webpack_require__(/*! ./GridFieldCell */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/GridField/GridFieldCell.js"));
var _GridFieldAction = _interopRequireDefault(__webpack_require__(/*! ./GridFieldAction */ "./client/src/components/GridField/GridFieldAction.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const NotYetLoaded = [];
const GridField = ({
  data,
  records,
  config,
  actions
}) => {
  (0, _react.useEffect)(() => {
    actions.fetchRecords(data.recordType, data.collectionReadEndpoint.method, data.collectionReadEndpoint.url);
  }, []);
  const editRecord = (event, id) => {
    event.preventDefault();
    if (!data) {
      return;
    }
    if (typeof data.onEditRecord === 'function') {
      data.onEditRecord(event, id);
    }
  };
  const deleteRecord = (event, id) => {
    event.preventDefault();
    const headers = {};
    headers[_FormConstants.default.CSRF_HEADER] = config.SecurityID;
    if (!confirm(_i18n.default._t('CampaignAdmin.DELETECAMPAIGN', 'Are you sure you want to delete this record?'))) {
      return;
    }
    actions.deleteRecord(data.recordType, id, data.itemDeleteEndpoint.method, data.itemDeleteEndpoint.url, headers);
  };
  const createRowActions = record => _react.default.createElement(_GridFieldCell.default, {
    className: "grid-field__cell--actions",
    key: "Actions"
  }, _react.default.createElement(_GridFieldAction.default, {
    icon: "cog",
    onClick: editRecord,
    record: record
  }), _react.default.createElement(_GridFieldAction.default, {
    icon: "cancel",
    onClick: deleteRecord,
    record: record
  }));
  const createCell = (record, column) => {
    const handleDrillDown = data.onDrillDown;
    const cellProps = {
      className: handleDrillDown ? 'grid-field__cell--drillable' : '',
      onDrillDown: handleDrillDown ? event => handleDrillDown(event, record) : null,
      key: `${column.name}`,
      width: column.width
    };
    const val = column.field.split('.').reduce((a, b) => a[b], record);
    return (0, _castStringToElement.default)(_GridFieldCell.default, val, cellProps);
  };
  const createRow = record => {
    const rowProps = {
      className: data.onDrillDown ? 'grid-field__row--drillable' : '',
      key: `${record.ID}`
    };
    const cells = data.columns.map(column => createCell(record, column));
    const rowActions = createRowActions(record);
    return _react.default.createElement(_GridFieldRow.default, rowProps, cells, rowActions);
  };
  if (records === NotYetLoaded) {
    return _react.default.createElement("div", null, _i18n.default._t('CampaignAdmin.LOADING', 'Loading...'));
  }
  if (!records.length) {
    return _react.default.createElement("div", null, _i18n.default._t('CampaignAdmin.NO_RECORDS', 'No campaigns created yet.'));
  }
  const actionPlaceholder = _react.default.createElement("th", {
    key: "holder",
    className: "grid-field__action-placeholder"
  });
  const headerCells = data.columns.map(column => _react.default.createElement(_GridFieldHeaderCell.default, {
    key: column.name
  }, column.name));
  const header = _react.default.createElement(_GridFieldHeader.default, null, headerCells.concat(actionPlaceholder));
  const rows = records.map(record => createRow(record));
  return _react.default.createElement(_GridFieldTable.default, {
    header: header,
    rows: rows
  });
};
exports.Component = GridField;
GridField.propTypes = {
  data: _propTypes.default.shape({
    recordType: _propTypes.default.string.isRequired,
    headerColumns: _propTypes.default.array,
    collectionReadEndpoint: _propTypes.default.object,
    onDrillDown: _propTypes.default.func,
    onEditRecord: _propTypes.default.func
  })
};
function mapStateToProps(state, ownProps) {
  const recordType = ownProps.data && ownProps.data.recordType;
  return {
    config: state.config,
    records: recordType && state.records[recordType] ? state.records[recordType] : NotYetLoaded
  };
}
function mapDispatchToProps(dispatch) {
  return {
    actions: (0, _redux.bindActionCreators)(actionsImport, dispatch)
  };
}
var _default = exports["default"] = (0, _reactRedux.connect)(mapStateToProps, mapDispatchToProps)(GridField);

/***/ }),

/***/ "./client/src/components/GridField/GridFieldAction.js":
/*!************************************************************!*\
  !*** ./client/src/components/GridField/GridFieldAction.js ***!
  \************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const GridFieldAction = ({
  onClick,
  icon,
  record
}) => {
  const handleClick = event => {
    onClick(event, record.ID);
  };
  return _react.default.createElement("button", {
    className: "grid-field__icon-action btn--icon-lg",
    onClick: handleClick
  }, _react.default.createElement("span", {
    className: `font-icon-${icon}`,
    "aria-hidden": "true"
  }));
};
GridFieldAction.propTypes = {
  onClick: _propTypes.default.func.isRequired
};
var _default = exports["default"] = GridFieldAction;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/GridField/GridFieldCell.js":
/*!************************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/GridField/GridFieldCell.js ***!
  \************************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const GridFieldCell = ({
  className,
  onDrillDown,
  ...props
}) => {
  const handleDrillDown = event => {
    if (typeof onDrillDown === 'function') {
      onDrillDown(event);
    }
  };
  const classNames = ['grid-field__cell', className];
  return (_react.default.createElement("td", _extends({}, props, {
      className: (0, _classnames.default)(classNames),
      onClick: handleDrillDown
    }))
  );
};
GridFieldCell.propTypes = {
  className: _propTypes.default.string,
  onDrillDown: _propTypes.default.func
};
var _default = exports["default"] = GridFieldCell;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/GridField/GridFieldHeader.js":
/*!**************************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/GridField/GridFieldHeader.js ***!
  \**************************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _GridFieldRow = _interopRequireDefault(__webpack_require__(/*! ./GridFieldRow */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/GridField/GridFieldRow.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const GridFieldHeader = props => _react.default.createElement(_GridFieldRow.default, null, props.children);
var _default = exports["default"] = GridFieldHeader;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/GridField/GridFieldHeaderCell.js":
/*!******************************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/GridField/GridFieldHeaderCell.js ***!
  \******************************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const GridFieldHeaderCell = props => _react.default.createElement("th", null, props.children);
var _default = exports["default"] = GridFieldHeaderCell;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/GridField/GridFieldRow.js":
/*!***********************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/GridField/GridFieldRow.js ***!
  \***********************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const GridFieldRow = props => {
  const className = `grid-field__row ${props.className}`;
  return _react.default.createElement("tr", {
    tabIndex: 0,
    className: className
  }, props.children);
};
var _default = exports["default"] = GridFieldRow;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/GridField/GridFieldTable.js":
/*!*************************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/GridField/GridFieldTable.js ***!
  \*************************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const GridFieldTable = ({
  header,
  rows
}) => {
  const generateHeader = () => {
    if (typeof header !== 'undefined') {
      return header;
    }
    return null;
  };
  const generateRows = () => {
    if (typeof rows !== 'undefined') {
      return rows;
    }
    return null;
  };
  return _react.default.createElement("div", {
    className: "grid-field"
  }, _react.default.createElement("table", {
    className: "table table-hover grid-field__table"
  }, _react.default.createElement("thead", null, generateHeader()), _react.default.createElement("tbody", null, generateRows())));
};
GridFieldTable.propTypes = {
  header: _propTypes.default.object,
  rows: _propTypes.default.array
};
var _default = exports["default"] = GridFieldTable;

/***/ }),

/***/ "./client/src/components/GridFieldActions/GridFieldActions.js":
/*!********************************************************************!*\
  !*** ./client/src/components/GridFieldActions/GridFieldActions.js ***!
  \********************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _GridFieldDropdownAction = _interopRequireDefault(__webpack_require__(/*! ./GridFieldDropdownAction */ "./client/src/components/GridFieldActions/GridFieldDropdownAction.js"));
var _ActionMenu = _interopRequireDefault(__webpack_require__(/*! ../ActionMenu/ActionMenu */ "./client/src/components/ActionMenu/ActionMenu.js"));
var _GridFieldDropdownActionType = _interopRequireDefault(__webpack_require__(/*! ./GridFieldDropdownActionType */ "./client/src/components/GridFieldActions/GridFieldDropdownActionType.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const GridFieldActions = ({
  schema
}) => {
  const renderMultipleActions = schemaInput => {
    const groupedActions = schemaInput.reduce((groups, action) => {
      const groupsList = groups;
      const groupName = action.group;
      if (!groupName) {
        throw new Error(`Action: \"${action.title}\" has no group assigned`);
      }
      if (!groupsList[groupName]) {
        groupsList[groupName] = [];
      }
      groupsList[groupName].push(action);
      return groupsList;
    }, []);
    const dropdownMenuProps = {
      end: true
    };
    const dropdownToggleClassNames = ['action-menu__toggle', 'btn', 'btn--no-text', 'btn-sm'];
    return _react.default.createElement(_ActionMenu.default, {
      dropdownMenuProps: dropdownMenuProps,
      dropdownToggleClassNames: dropdownToggleClassNames
    }, Object.keys(groupedActions).map((group, groupIndex) => [groupIndex !== 0 && _react.default.createElement(_reactstrap.DropdownItem, {
      divider: true,
      key: group
    }), groupedActions[group].map((action, actionIndex) => _react.default.createElement(_GridFieldDropdownAction.default, {
      data: action.data,
      title: action.title,
      type: action.type,
      url: action.url,
      key: actionIndex
    }))]));
  };
  const renderSingleAction = action => {
    const {
      type,
      title,
      data
    } = action;
    let {
      url
    } = action;
    let buttonType;
    if (type === 'submit') {
      buttonType = 'submit';
      url = undefined;
    }
    const className = (0, _classnames.default)('action', data.classNames);
    return _react.default.createElement(_reactstrap.Button, {
      className: className,
      type: buttonType,
      href: url,
      "data-url": data['data-url'],
      "data-action-state": data['data-action-state'],
      name: data.name,
      color: "secondary"
    }, data.icon && _react.default.createElement("span", {
      className: `font-icon-${data.icon}`,
      "aria-hidden": "true"
    }), title);
  };
  if (schema.length > 1) {
    return renderMultipleActions(schema);
  } else if (schema.length === 1) {
    return renderSingleAction(schema[0]);
  }
  return null;
};
const actionShape = _GridFieldDropdownActionType.default;
actionShape.group = _propTypes.default.string;
GridFieldActions.propTypes = _propTypes.default.arrayOf(_propTypes.default.shape(actionShape)).isRequired;
var _default = exports["default"] = (0, _react.memo)(GridFieldActions);

/***/ }),

/***/ "./client/src/components/GridFieldActions/GridFieldDropdownAction.js":
/*!***************************************************************************!*\
  !*** ./client/src/components/GridFieldActions/GridFieldDropdownAction.js ***!
  \***************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _GridFieldDropdownActionType = _interopRequireDefault(__webpack_require__(/*! ./GridFieldDropdownActionType */ "./client/src/components/GridFieldActions/GridFieldDropdownActionType.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const GridFieldDropdownAction = ({
  type,
  title,
  data,
  url
}) => {
  const className = (0, _classnames.default)('action', data.classNames);
  let elementType = null;
  switch (type) {
    case 'submit':
    case 'button':
      elementType = 'button';
      url = undefined;
      break;
    case 'link':
      elementType = 'a';
      break;
    default:
      elementType = undefined;
      break;
  }
  return _react.default.createElement(_reactstrap.DropdownItem, {
    className: className,
    href: url,
    tag: elementType,
    type: elementType === 'button' ? 'button' : undefined,
    "data-url": data['data-url'],
    "data-action-state": data['data-action-state'],
    name: data.name
  }, data.icon && _react.default.createElement("span", {
    className: `font-icon-${data.icon}`,
    "aria-hidden": "true"
  }), title);
};
GridFieldDropdownAction.propTypes = _GridFieldDropdownActionType.default;
var _default = exports["default"] = (0, _react.memo)(GridFieldDropdownAction);

/***/ }),

/***/ "./client/src/components/GridFieldActions/GridFieldDropdownActionType.js":
/*!*******************************************************************************!*\
  !*** ./client/src/components/GridFieldActions/GridFieldDropdownActionType.js ***!
  \*******************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
var _default = exports["default"] = {
  data: _propTypes.default.object,
  title: _propTypes.default.string.isRequired,
  type: _propTypes.default.oneOf(['submit', 'link']),
  url: _propTypes.default.string
};

/***/ }),

/***/ "./client/src/components/HeaderField/HeaderField.js":
/*!**********************************************************!*\
  !*** ./client/src/components/HeaderField/HeaderField.js ***!
  \**********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function HeaderField({
  className = '',
  extraClass = '',
  id,
  data: {
    headingLevel,
    title
  }
}) {
  const Heading = `h${headingLevel || 3}`;
  return _react.default.createElement("div", {
    className: "field"
  }, _react.default.createElement(Heading, {
    className: (0, _classnames.default)(className, extraClass),
    id: id
  }, title));
}
HeaderField.propTypes = {
  className: _propTypes.default.string,
  extraClass: _propTypes.default.string,
  id: _propTypes.default.string,
  data: _propTypes.default.oneOfType([_propTypes.default.array, _propTypes.default.shape({
    headingLevel: _propTypes.default.number,
    title: _propTypes.default.string
  })]).isRequired
};
var _default = exports["default"] = HeaderField;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/HiddenField/HiddenField.js":
/*!************************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/HiddenField/HiddenField.js ***!
  \************************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const getInputProps = props => ({
  className: (0, _classnames.default)(props.className, props.extraClass),
  id: props.id,
  name: props.name,
  type: 'hidden',
  value: props.value || ''
});
const HiddenField = _props => {
  const defaultProps = {
    className: '',
    extraClass: '',
    value: ''
  };
  const props = {
    ...defaultProps,
    ..._props
  };
  return _react.default.createElement(_reactstrap.Input, getInputProps(props));
};
HiddenField.propTypes = {
  className: _propTypes.default.string,
  id: _propTypes.default.string,
  extraClass: _propTypes.default.string,
  name: _propTypes.default.string.isRequired,
  value: _propTypes.default.any
};
var _default = exports["default"] = HiddenField;

/***/ }),

/***/ "./client/src/components/HtmlReadonlyField/HtmlReadonlyField.js":
/*!**********************************************************************!*\
  !*** ./client/src/components/HtmlReadonlyField/HtmlReadonlyField.js ***!
  \**********************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _FieldHolder = _interopRequireDefault(__webpack_require__(/*! components/FieldHolder/FieldHolder */ "./client/src/components/FieldHolder/FieldHolder.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const HtmlReadonlyField = _props => {
  const defaultProps = {
    extraClass: '',
    className: ''
  };
  const props = {
    ...defaultProps,
    ..._props
  };
  const getInputProps = () => ({
    className: `${props.className} ${props.extraClass}`,
    id: props.id,
    name: props.name
  });
  return _react.default.createElement(_reactstrap.Input, _extends({
    plaintext: true,
    tag: "p",
    dangerouslySetInnerHTML: {
      __html: props.value
    }
  }, getInputProps()));
};
exports.Component = HtmlReadonlyField;
HtmlReadonlyField.propTypes = {
  id: _propTypes.default.string,
  name: _propTypes.default.string.isRequired,
  extraClass: _propTypes.default.string,
  value: _propTypes.default.string
};
var _default = exports["default"] = (0, _FieldHolder.default)(HtmlReadonlyField);

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/InputField/InputField.js":
/*!**********************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/InputField/InputField.js ***!
  \**********************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.render = exports.propTypes = exports.handleChange = exports.getInputProps = exports["default"] = exports.Component = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _Tip = _interopRequireWildcard(__webpack_require__(/*! components/Tip/Tip */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Tip/Tip.js"));
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const getInputProps = (props, handleChangeFn) => {
  const inputProps = {
    className: `${props.className || ''} ${props.extraClass || ''}`,
    id: props.id,
    name: props.name,
    disabled: props.disabled,
    readOnly: props.readOnly,
    value: props.value || '',
    placeholder: props.placeholder,
    autoFocus: props.autoFocus,
    maxLength: props.data && props.data.maxlength,
    type: props.type || null,
    onBlur: props.onBlur,
    onFocus: props.onFocus
  };
  if (props.attributes && !Array.isArray(props.attributes)) {
    Object.assign(inputProps, props.attributes);
  }
  if (!props.readOnly) {
    Object.assign(inputProps, {
      onChange: event => handleChangeFn(props, event)
    });
  }
  return inputProps;
};
exports.getInputProps = getInputProps;
const handleChange = (props, event) => {
  if (typeof props.onChange === 'function') {
    if (!event.target) {
      return;
    }
    props.onChange(event, {
      id: props.id,
      value: event.target.value
    });
  }
};
exports.handleChange = handleChange;
const renderFieldWithTip = (props, inputProps) => {
  const {
    id,
    title,
    tip
  } = props;
  return _react.default.createElement(_reactstrap.InputGroup, null, _react.default.createElement(_reactstrap.Input, inputProps), _react.default.createElement(_Tip.default, _extends({}, tip, {
    fieldTitle: title,
    id: `${id}-tip`
  })));
};
const render = (props, inputProps) => {
  if (props.tip) {
    return renderFieldWithTip(props, inputProps);
  }
  return _react.default.createElement(_reactstrap.Input, inputProps);
};
exports.render = render;
const InputField = _props => {
  const defaultProps = {
    attributes: {},
    className: '',
    extraClass: '',
    type: 'text',
    value: ''
  };
  const props = {
    ...defaultProps,
    ..._props
  };
  const inputProps = getInputProps(props, handleChange);
  return render(props, inputProps);
};
exports.Component = InputField;
const inputFieldPropTypes = exports.propTypes = {
  extraClass: _propTypes.default.string,
  id: _propTypes.default.string,
  name: _propTypes.default.string.isRequired,
  onChange: _propTypes.default.func,
  onBlur: _propTypes.default.func,
  onFocus: _propTypes.default.func,
  value: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.number]),
  readOnly: _propTypes.default.bool,
  disabled: _propTypes.default.bool,
  placeholder: _propTypes.default.string,
  type: _propTypes.default.string,
  autoFocus: _propTypes.default.bool,
  attributes: _propTypes.default.oneOfType([_propTypes.default.object, _propTypes.default.array]),
  tip: _propTypes.default.shape(_Tip.tipShape),
  title: _propTypes.default.string
};
InputField.propTypes = inputFieldPropTypes;
var _default = exports["default"] = InputField;

/***/ }),

/***/ "./client/src/components/LabelField/LabelField.js":
/*!********************************************************!*\
  !*** ./client/src/components/LabelField/LabelField.js ***!
  \********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const LabelField = ({
  id,
  className = '',
  title,
  extraClass = '',
  data
}) => {
  const htmlFor = data && data.target;
  const classes = `form-label ${className} ${extraClass}`;
  return _react.default.createElement("label", {
    id: id,
    className: classes,
    htmlFor: htmlFor
  }, title);
};
LabelField.propTypes = {
  id: _propTypes.default.number,
  className: _propTypes.default.string,
  extraClass: _propTypes.default.string,
  title: _propTypes.default.node,
  data: _propTypes.default.shape({
    target: _propTypes.default.string
  })
};
var _default = exports["default"] = LabelField;

/***/ }),

/***/ "./client/src/components/ListboxField/ListboxField.js":
/*!************************************************************!*\
  !*** ./client/src/components/ListboxField/ListboxField.js ***!
  \************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reactSelect = _interopRequireDefault(__webpack_require__(/*! react-select */ "./node_modules/react-select/dist/react-select.esm.js"));
var _async = _interopRequireDefault(__webpack_require__(/*! react-select/async */ "./node_modules/react-select/async/dist/react-select-async.esm.js"));
var _asyncCreatable = _interopRequireDefault(__webpack_require__(/*! react-select/async-creatable */ "./node_modules/react-select/async-creatable/dist/react-select-async-creatable.esm.js"));
var _creatable = _interopRequireDefault(__webpack_require__(/*! react-select/creatable */ "./node_modules/react-select/creatable/dist/react-select-creatable.esm.js"));
var _EmotionCssCacheProvider = _interopRequireDefault(__webpack_require__(/*! containers/EmotionCssCacheProvider/EmotionCssCacheProvider */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/containers/EmotionCssCacheProvider/EmotionCssCacheProvider.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _isomorphicFetch = _interopRequireDefault(__webpack_require__(/*! isomorphic-fetch */ "./node_modules/isomorphic-fetch/fetch-npm-browserify.js"));
var _FieldHolder = _interopRequireDefault(__webpack_require__(/*! components/FieldHolder/FieldHolder */ "./client/src/components/FieldHolder/FieldHolder.js"));
var _url = _interopRequireDefault(__webpack_require__(/*! url */ "./node_modules/url/url.js"));
var _debouncePromise = _interopRequireDefault(__webpack_require__(/*! debounce-promise */ "./node_modules/debounce-promise/dist/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const ListboxField = _props => {
  const defaultProps = {
    labelKey: 'Title',
    valueKey: 'Value',
    disabled: false,
    lazyLoad: false,
    creatable: false,
    multi: false,
    SelectComponent: _reactSelect.default,
    AsyncCreatableSelectComponent: _asyncCreatable.default,
    AsyncSelectComponent: _async.default,
    CreatableSelectComponent: _creatable.default
  };
  const props = {
    ...defaultProps,
    ..._props
  };
  const propsRef = (0, _react.useRef)(props);
  propsRef.current = props;
  const [value, setValue] = (0, _react.useState)(props.value);
  const debouncedFetchOptions = (0, _react.useRef)(null);
  const getOptions = input => {
    const {
      lazyLoad,
      options
    } = props;
    if (!lazyLoad) {
      return Promise.resolve(options);
    }
    if (!input) {
      return Promise.resolve([]);
    }
    return debouncedFetchOptions.current(input);
  };
  const isControlled = () => typeof props.onChange === 'function';
  const handleChange = newValue => {
    if (isControlled()) {
      props.onChange(newValue);
      return;
    }
    setValue(newValue);
  };
  const handleOnBlur = () => {};
  const fetchOptions = input => {
    const {
      optionUrl,
      labelKey,
      valueKey
    } = propsRef.current;
    const fetchURL = _url.default.parse(optionUrl, true);
    fetchURL.query.term = input;
    return (0, _isomorphicFetch.default)(_url.default.format(fetchURL), {
      credentials: 'same-origin'
    }).then(response => response.json()).then(json => json.items.map(item => ({
      [labelKey]: item.Title,
      [valueKey]: item.Value,
      Selected: item.Selected
    })));
  };
  if (!debouncedFetchOptions.current) {
    debouncedFetchOptions.current = (0, _debouncePromise.default)(fetchOptions, 500);
  }
  const valueInOptions = (needle, options, valueKey) => {
    for (const item of options) {
      if (needle === item[valueKey]) {
        return true;
      }
    }
    return false;
  };
  const isValidNewOption = (inputValue, selectedValue, currentOptions) => {
    const {
      valueKey
    } = props;
    if (!inputValue) {
      return false;
    }
    if (Array.isArray(selectedValue)) {
      if (valueInOptions(inputValue, selectedValue, valueKey)) {
        return false;
      }
    } else if (inputValue === selectedValue[valueKey]) {
      return false;
    }
    return !valueInOptions(inputValue, currentOptions, valueKey);
  };
  const {
    lazyLoad,
    options,
    creatable,
    multi,
    disabled,
    labelKey,
    valueKey,
    SelectComponent,
    AsyncCreatableSelectComponent,
    AsyncSelectComponent,
    CreatableSelectComponent,
    ...passThroughAttributes
  } = props;
  const optionAttributes = lazyLoad ? {
    loadOptions: getOptions
  } : {
    options
  };
  let DynamicSelect = SelectComponent;
  if (lazyLoad && creatable) {
    DynamicSelect = AsyncCreatableSelectComponent;
  } else if (lazyLoad) {
    DynamicSelect = AsyncSelectComponent;
  } else if (creatable) {
    DynamicSelect = CreatableSelectComponent;
  }
  if (!isControlled()) {
    passThroughAttributes.value = value;
  }
  if (!multi && passThroughAttributes.value) {
    if (Object.keys(passThroughAttributes.value).length > 0) {
      const firstValue = passThroughAttributes.value[Object.keys(passThroughAttributes.value)[0]];
      if (typeof firstValue === 'object') {
        passThroughAttributes.value = firstValue;
      }
    }
  }
  return _react.default.createElement(_EmotionCssCacheProvider.default, null, _react.default.createElement(DynamicSelect, _extends({}, passThroughAttributes, {
    isMulti: multi,
    isDisabled: disabled,
    cacheOptions: true,
    onChange: handleChange,
    onBlur: handleOnBlur
  }, optionAttributes, {
    getOptionLabel: option => option[labelKey],
    getOptionValue: option => option[valueKey],
    noOptionsMessage: ({
      inputValue
    }) => inputValue ? _i18n.default._t('ListboxField.NO_OPTIONS', 'No options') : _i18n.default._t('ListboxField.TYPE_TO_SEARCH', 'Type to search'),
    isValidNewOption: isValidNewOption,
    getNewOptionData: (inputValue, label) => ({
      [labelKey]: label,
      [valueKey]: inputValue
    }),
    classNamePrefix: "ss-listbox-field"
  })));
};
exports.Component = ListboxField;
ListboxField.propTypes = {
  name: _propTypes.default.string.isRequired,
  labelKey: _propTypes.default.string.isRequired,
  valueKey: _propTypes.default.string.isRequired,
  lazyLoad: _propTypes.default.bool,
  creatable: _propTypes.default.bool,
  multi: _propTypes.default.bool,
  disabled: _propTypes.default.bool,
  options: _propTypes.default.arrayOf(_propTypes.default.object),
  optionUrl: _propTypes.default.string,
  value: _propTypes.default.any,
  onChange: _propTypes.default.func,
  onBlur: _propTypes.default.func,
  SelectComponent: _propTypes.default.oneOfType([_propTypes.default.object, _propTypes.default.func]),
  AsyncCreatableSelectComponent: _propTypes.default.oneOfType([_propTypes.default.object, _propTypes.default.func]),
  AsyncSelectComponent: _propTypes.default.oneOfType([_propTypes.default.object, _propTypes.default.func]),
  CreatableSelectComponent: _propTypes.default.oneOfType([_propTypes.default.object, _propTypes.default.func])
};
var _default = exports["default"] = (0, _FieldHolder.default)(ListboxField);

/***/ }),

/***/ "./client/src/components/LiteralField/LiteralField.js":
/*!************************************************************!*\
  !*** ./client/src/components/LiteralField/LiteralField.js ***!
  \************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const LiteralField = ({
  className = '',
  extraClass = '',
  id,
  name,
  value
}) => {
  const getContent = () => ({
    __html: value
  });
  const getInputProps = () => ({
    className: `${className} ${extraClass}`,
    id,
    name
  });
  return _react.default.createElement("div", _extends({}, getInputProps(), {
    dangerouslySetInnerHTML: getContent()
  }));
};
LiteralField.propTypes = {
  id: _propTypes.default.string,
  name: _propTypes.default.string.isRequired,
  extraClass: _propTypes.default.string,
  value: _propTypes.default.string
};
var _default = exports["default"] = LiteralField;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Loading/CircularLoading.js":
/*!************************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Loading/CircularLoading.js ***!
  \************************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const CircularLoading = ({
  className,
  size = '6em',
  block = false
}) => {
  const classNames = (0, _classnames.default)('ss-circular-loading-indicator', className, {
    'ss-circular-loading-indicator--block': block
  });
  return _react.default.createElement("div", {
    style: {
      height: size,
      width: size
    },
    className: classNames
  });
};
CircularLoading.propTypes = {
  className: _propTypes.default.string,
  block: _propTypes.default.bool,
  size: _propTypes.default.string
};
var _default = exports["default"] = (0, _react.memo)(CircularLoading);

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Loading/Loading.js":
/*!****************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Loading/Loading.js ***!
  \****************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _uuid = __webpack_require__(/*! uuid */ "./node_modules/uuid/dist/cjs-browser/index.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function Loading({
  containerClass = 'flexbox-area-grow'
}) {
  const id = (0, _uuid.v4)();
  return _react.default.createElement("div", {
    className: containerClass
  }, _react.default.createElement("div", {
    key: "overlay",
    className: "cms-content-loading-overlay ui-widget-overlay-light"
  }), _react.default.createElement("div", {
    key: "spinner",
    className: "cms-content-loading-spinner"
  }, _react.default.createElement("div", {
    className: "spinner"
  }, _react.default.createElement("svg", {
    fill: "none",
    xmlns: "http://www.w3.org/2000/svg",
    xmlnsXlink: "http://www.w3.org/1999/xlink",
    width: "512",
    height: "297",
    viewBox: "0 0 512 297",
    className: "spinner__animation"
  }, _react.default.createElement("defs", null, _react.default.createElement("path", {
    id: `spinner__animation__outline_right_${id}`,
    d: "M253 29L145 105C130 115 126 136 137 150C147 165 168 169 183 159L291 83C335 52 397 63 428 107C459 152 448 214 404 245L370 268C398 316 461 296 490 245C520 191 519 123 482 70C430 -4 327 -22 253 29Z"
  }), _react.default.createElement("path", {
    id: `spinner__animation__outline_left_${id}`,
    d: "M258 266L366 191C381 180 385 160 374 145C364 130 343 127 328 137L220 212C176 244 114 233 83 188C52 144 63 82 107 51L141 27C113 -20 50 -0 21 51C-8 104 -7 172 29 226C81 300 184 318 258 266V266Z"
  }), _react.default.createElement("clipPath", {
    id: `spinner__animation__mask_right_${id}`
  }, _react.default.createElement("use", {
    href: `#spinner__animation__outline_right_${id}`
  })), _react.default.createElement("clipPath", {
    id: `spinner__animation__mask_left_${id}`
  }, _react.default.createElement("use", {
    href: `#spinner__animation__outline_left_${id}`
  }))), _react.default.createElement("use", {
    className: "spinner__animation__empty",
    href: `#spinner__animation__outline_left_${id}`
  }), _react.default.createElement("use", {
    className: "spinner__animation__empty",
    href: `#spinner__animation__outline_right_${id}`
  }), _react.default.createElement("path", {
    d: "M 379,145 236,242 C 179,282 102,273 62,216 22,159 19,77 76,37 L 135,7",
    className: "spinner__animation__fill-left",
    clipPath: `url(#spinner__animation__mask_left_${id})`
  }), _react.default.createElement("path", {
    d: "M 138,148 281,50 c 57,-39 129,-30 169,26 39,56 41,136 -14,178 l -47,40",
    className: "spinner__animation__fill-right",
    clipPath: `url(#spinner__animation__mask_right_${id})`
  }), _react.default.createElement("path", {
    d: "M253 29L145 105C130 115 126 136 137 150C147 165 168 169 183 159L291 83C335 52 397 63 428 107C459 152 448 214 404 245L370 268C398 316 461 296 490 245C520 191 519 123 482 70C430 -4 327 -22 253 29Z"
  })))));
}
Loading.propTypes = {
  containerClass: _propTypes.default.string
};
var _default = exports["default"] = Loading;

/***/ }),

/***/ "./client/src/components/LookupField/LookupField.js":
/*!**********************************************************!*\
  !*** ./client/src/components/LookupField/LookupField.js ***!
  \**********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _FieldHolder = _interopRequireDefault(__webpack_require__(/*! components/FieldHolder/FieldHolder */ "./client/src/components/FieldHolder/FieldHolder.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const LookupField = _props => {
  const defaultProps = {
    extraClass: '',
    className: '',
    value: []
  };
  const props = {
    ...defaultProps,
    ..._props
  };
  const getValueCSV = () => {
    const values = props.value;
    if (!Array.isArray(values) && (values || typeof values === 'string' || typeof values === 'number')) {
      const item = props.source.find(next => next.value === values);
      if (item) {
        return item.title;
      }
      return '';
    }
    if (!values || !values.length) {
      return '';
    }
    return values.map(value => {
      const item = props.source.find(next => next.value === value);
      return item && item.title;
    }).filter(value => `${value}`.length).join(', ');
  };
  const getFieldProps = () => ({
    id: props.id,
    name: props.name,
    className: `${props.className} ${props.extraClass}`
  });
  if (!props.source) {
    return null;
  }
  const none = `('${_i18n.default._t('Admin.NONE', 'None')}')`;
  const value = getValueCSV() || none;
  return _react.default.createElement(_reactstrap.Input, _extends({
    plaintext: true
  }, getFieldProps(), {
    tag: "p"
  }), value);
};
exports.Component = LookupField;
LookupField.propTypes = {
  extraClass: _propTypes.default.string,
  id: _propTypes.default.string,
  name: _propTypes.default.string.isRequired,
  source: _propTypes.default.arrayOf(_propTypes.default.shape({
    value: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.number]),
    title: _propTypes.default.any,
    disabled: _propTypes.default.bool
  })),
  value: _propTypes.default.any
};
var _default = exports["default"] = (0, _FieldHolder.default)(LookupField);

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Modal/Modal.js":
/*!************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Modal/Modal.js ***!
  \************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _ModalCloseButton = _interopRequireDefault(__webpack_require__(/*! ./ModalCloseButton */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Modal/ModalCloseButton.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function parseTitle(title) {
  if (typeof title === 'object') {
    const doc = new DOMParser().parseFromString(title.html, 'text/html');
    return doc.body.textContent || '';
  }
  return title;
}
const Modal = ({
  children,
  className,
  isOpen = false,
  modalClassName,
  ModalComponent = _reactstrap.Modal,
  ModalHeaderComponent = _reactstrap.ModalHeader,
  ModalCloseButtonComponent = _ModalCloseButton.default,
  onClosed,
  showCloseButton,
  size,
  title = null
}) => _react.default.createElement(ModalComponent, {
  isOpen: isOpen,
  toggle: onClosed,
  className: className,
  modalClassName: modalClassName,
  size: size
}, title !== false && _react.default.createElement(ModalHeaderComponent, {
  toggle: onClosed,
  title: title,
  close: _react.default.createElement(ModalCloseButtonComponent, {
    onClosed: onClosed
  })
}, parseTitle(title)), title === false && showCloseButton === true && typeof onClosed === 'function' && _react.default.createElement("button", {
  type: "button",
  className: "btn-close modal__close-button",
  onClick: onClosed,
  "aria-label": _i18n.default._t('Admin.CLOSE', 'Close')
}), children);
Modal.propTypes = {
  className: _propTypes.default.string,
  isOpen: _propTypes.default.bool,
  modalClassName: _propTypes.default.string,
  ModalComponent: _propTypes.default.oneOfType([_propTypes.default.object, _propTypes.default.func]),
  ModalHeaderComponent: _propTypes.default.oneOfType([_propTypes.default.object, _propTypes.default.func]),
  ModalCloseButtonComponent: _propTypes.default.oneOfType([_propTypes.default.object, _propTypes.default.func]),
  onClosed: _propTypes.default.func,
  size: _propTypes.default.oneOf(['', 'sm', 'lg', 'xl']),
  showCloseButton: _propTypes.default.bool,
  title: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.bool, _propTypes.default.shape({
    html: _propTypes.default.string
  })])
};
var _default = exports["default"] = Modal;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Modal/ModalCloseButton.js":
/*!***********************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Modal/ModalCloseButton.js ***!
  \***********************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _Button = _interopRequireDefault(__webpack_require__(/*! components/Button/Button */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Button/Button.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const ModalCloseButton = ({
  onClosed,
  classNames
}) => _react.default.createElement(_Button.default, {
  className: `btn btn-close btn--icon-xl btn--no-text modal__close-button ${classNames}`,
  onClick: onClosed,
  "aria-label": _i18n.default._t('Admin.CLOSE', 'Close'),
  title: _i18n.default._t('Admin.CLOSE', 'Close'),
  icon: "cancel"
});
ModalCloseButton.propTypes = {
  classNames: _propTypes.default.string,
  onClosed: _propTypes.default.func
};
var _default = exports["default"] = ModalCloseButton;

/***/ }),

/***/ "./client/src/components/NotFoundComponent/NotFoundComponent.js":
/*!**********************************************************************!*\
  !*** ./client/src/components/NotFoundComponent/NotFoundComponent.js ***!
  \**********************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _FormAlert = _interopRequireDefault(__webpack_require__(/*! components/FormAlert/FormAlert */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/FormAlert/FormAlert.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const NotFoundComponent = ({
  itemName,
  name,
  value
}) => _react.default.createElement("div", {
  className: (0, _classnames.default)(itemName, 'not-found-component')
}, _react.default.createElement(_FormAlert.default, {
  value: _i18n.default.inject(_i18n.default._t('Admin.NOT_FOUND_COMPONENT', 'The component here ({component}) failed to load, there is a chance that you may lose data when saving due to this.'), {
    component: itemName
  })
}), name && typeof value === 'string' ? _react.default.createElement("input", {
  type: "hidden",
  name: name,
  value: value
}) : null);
NotFoundComponent.propTypes = {
  itemName: _propTypes.default.string.isRequired,
  name: _propTypes.default.string,
  value: _propTypes.default.any
};
var _default = exports["default"] = NotFoundComponent;

/***/ }),

/***/ "./client/src/components/NumberField/NumberField.js":
/*!**********************************************************!*\
  !*** ./client/src/components/NumberField/NumberField.js ***!
  \**********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
var _FieldHolder = _interopRequireDefault(__webpack_require__(/*! components/FieldHolder/FieldHolder */ "./client/src/components/FieldHolder/FieldHolder.js"));
var _InputField = __webpack_require__(/*! ../InputField/InputField */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/InputField/InputField.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const getInputProps = props => {
  const inputProps = (0, _InputField.getInputProps)(props, _InputField.handleChange);
  Object.assign(inputProps, {
    type: 'number'
  });
  return inputProps;
};
const NumberField = _props => {
  const defaultProps = {
    attributes: {},
    className: '',
    extraClass: '',
    type: 'text',
    value: ''
  };
  const props = {
    ...defaultProps,
    ..._props
  };
  const inputProps = getInputProps(props);
  return (0, _InputField.render)(props, inputProps);
};
exports.Component = NumberField;
NumberField.propTypes = _InputField.propTypes;
var _default = exports["default"] = (0, _FieldHolder.default)(NumberField);

/***/ }),

/***/ "./client/src/components/OptionsetField/OptionField.js":
/*!*************************************************************!*\
  !*** ./client/src/components/OptionsetField/OptionField.js ***!
  \*************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _castStringToElement = _interopRequireDefault(__webpack_require__(/*! lib/castStringToElement */ "./client/src/lib/castStringToElement.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const OptionField = _props => {
  const defaultProps = {
    extraClass: '',
    className: '',
    type: 'radio',
    leftTitle: null,
    rightTitle: null
  };
  const props = {
    ...defaultProps,
    ..._props
  };
  const handleChange = event => {
    if (props.readOnly || props.disabled) {
      event.preventDefault();
      return;
    }
    let callback = null;
    if (typeof props.onChange === 'function') {
      callback = props.onChange;
    } else if (typeof props.onClick === 'function') {
      callback = props.onClick;
    }
    if (callback) {
      callback(event, {
        id: props.id,
        value: event.target.checked ? 1 : 0
      });
    }
  };
  const getInputProps = () => {
    const classes = (0, _classnames.default)({
      [props.className]: true,
      [props.extraClass]: true,
      checked: props.value,
      disabled: props.readOnly,
      'option-field--disabled': props.readOnly || props.disabled
    });
    const inputProps = {
      id: props.id,
      type: props.type,
      name: props.name,
      disabled: props.disabled || props.readOnly,
      readOnly: props.readOnly,
      className: classes,
      onChange: handleChange,
      checked: !!props.value,
      value: 1
    };
    if (props.role) {
      inputProps.role = props.role;
    }
    return inputProps;
  };
  const leftTitle = props.leftTitle !== null ? props.leftTitle : props.title;
  const labelText = props.rightTitle !== null ? `${leftTitle} ${props.rightTitle}` : leftTitle;
  return _react.default.createElement(_reactstrap.FormGroup, {
    check: true
  }, _react.default.createElement(_reactstrap.Label, {
    check: true
  }, _react.default.createElement(_reactstrap.Input, getInputProps()), (0, _castStringToElement.default)('span', labelText)));
};
exports.Component = OptionField;
OptionField.propTypes = {
  type: _propTypes.default.oneOf(['checkbox', 'radio']),
  role: _propTypes.default.string,
  leftTitle: _propTypes.default.any,
  rightTitle: _propTypes.default.any,
  title: _propTypes.default.any,
  extraClass: _propTypes.default.string,
  id: _propTypes.default.string,
  name: _propTypes.default.string,
  onChange: _propTypes.default.func,
  value: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.number, _propTypes.default.bool]),
  readOnly: _propTypes.default.bool,
  disabled: _propTypes.default.bool
};
var _default = exports["default"] = OptionField;

/***/ }),

/***/ "./client/src/components/OptionsetField/OptionsetField.js":
/*!****************************************************************!*\
  !*** ./client/src/components/OptionsetField/OptionsetField.js ***!
  \****************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _OptionField = _interopRequireDefault(__webpack_require__(/*! components/OptionsetField/OptionField */ "./client/src/components/OptionsetField/OptionField.js"));
var _FieldHolder = _interopRequireDefault(__webpack_require__(/*! components/FieldHolder/FieldHolder */ "./client/src/components/FieldHolder/FieldHolder.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const OptionsetField = _props => {
  const defaultProps = {
    extraClass: '',
    className: '',
    itemClass: ''
  };
  const props = {
    ...defaultProps,
    ..._props
  };
  const getItemKey = (item, index) => {
    const value = item.value || `empty${index}`;
    return `${props.id}-${value}`;
  };
  const handleChange = (event, field) => {
    if (typeof props.onChange === 'function') {
      if (field.value === 1) {
        const sourceItem = props.source.find((item, index) => getItemKey(item, index) === field.id);
        props.onChange(event, {
          id: props.id,
          value: sourceItem.value
        });
      }
    }
  };
  const getOptionProps = (item, index) => {
    const key = getItemKey(item, index);
    return {
      key,
      id: key,
      name: props.name,
      className: `${props.itemClass} option-val--${item.value}`,
      disabled: item.disabled || props.disabled,
      readOnly: props.readOnly,
      onChange: handleChange,
      value: `${props.value}` === `${item.value}`,
      title: item.title,
      type: 'radio',
      role: 'option'
    };
  };
  if (!props.source) {
    return null;
  }
  return _react.default.createElement("div", {
    role: "listbox"
  }, props.source.map((item, index) => _react.default.createElement(_OptionField.default, _extends({}, getOptionProps(item, index), {
    hideLabels: true
  }))));
};
exports.Component = OptionsetField;
OptionsetField.propTypes = {
  extraClass: _propTypes.default.string,
  itemClass: _propTypes.default.string,
  id: _propTypes.default.string,
  name: _propTypes.default.string.isRequired,
  source: _propTypes.default.arrayOf(_propTypes.default.shape({
    value: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.number]),
    title: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.number]),
    disabled: _propTypes.default.bool
  })),
  onChange: _propTypes.default.func,
  value: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.number]),
  readOnly: _propTypes.default.bool,
  disabled: _propTypes.default.bool
};
var _default = exports["default"] = (0, _FieldHolder.default)(OptionsetField);

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Paginator/Paginator.js":
/*!********************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Paginator/Paginator.js ***!
  \********************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.Component = Paginator;
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function Paginator({
  title = '',
  ...props
}) {
  const totalPages = Math.ceil(props.totalItems / props.maxItemsPerPage);
  function createOptions() {
    const options = [];
    for (let page = 1; page <= totalPages; page++) {
      options.push(_react.default.createElement("option", {
        key: page,
        value: page
      }, page));
    }
    return options;
  }
  function handleChangePage(page) {
    props.onChangePage(page);
  }
  function handleSelect(evt) {
    const page = evt.target.value * 1;
    handleChangePage(page);
  }
  function handlePrev() {
    handleChangePage(props.currentPage - 1);
  }
  function handleNext() {
    handleChangePage(props.currentPage + 1);
  }
  function renderSelect() {
    const current = props.currentPage;
    const total = totalPages;
    const ariaLabel = _i18n.default.inject(_i18n.default._t('Admin.CURRENT_PAGE_CURRENTLY', 'Current page, currently {current} of {total}'), {
      current,
      total
    });
    return _react.default.createElement(_react.default.Fragment, null, _react.default.createElement("select", {
      value: current,
      onChange: evt => handleSelect(evt),
      "aria-label": ariaLabel
    }, createOptions()), " / ", totalPages);
  }
  function renderPrevButton() {
    if (props.currentPage === 1) {
      return null;
    }
    const label = _i18n.default._t('Admin.PREVIOUS', 'Previous');
    return _react.default.createElement("button", {
      type: "button",
      onClick: () => handlePrev()
    }, _react.default.createElement("span", {
      className: "paginator-icon font-icon-angle-left",
      "aria-hidden": "true"
    }), _react.default.createElement("span", {
      className: "visually-hidden"
    }, label));
  }
  function renderNextButton() {
    if (props.currentPage === totalPages) {
      return null;
    }
    const label = _i18n.default._t('Admin.NEXT', 'Next');
    return _react.default.createElement("button", {
      type: "button",
      onClick: () => handleNext()
    }, _react.default.createElement("span", {
      className: "paginator-icon font-icon-angle-right",
      "aria-hidden": "true"
    }), _react.default.createElement("span", {
      className: "visually-hidden"
    }, label));
  }
  function getAriaLabel() {
    return title ? _i18n.default.inject(_i18n.default._t('Admin.PAGINATION_FOR_TITLE', 'Pagination for {title}'), {
      title
    }) : _i18n.default._t('Admin.PAGINATION', 'Pagination');
  }
  return _react.default.createElement("nav", {
    "aria-label": getAriaLabel(),
    className: "paginator-footer"
  }, _react.default.createElement("div", null, _react.default.createElement("div", {
    className: "paginator-prev"
  }, renderPrevButton()), _react.default.createElement("div", {
    className: "paginator-page"
  }, renderSelect()), _react.default.createElement("div", {
    className: "paginator-next"
  }, renderNextButton())));
}
Paginator.propTypes = {
  totalItems: _propTypes.default.number.isRequired,
  maxItemsPerPage: _propTypes.default.number.isRequired,
  currentPage: _propTypes.default.number.isRequired,
  onChangePage: _propTypes.default.func.isRequired,
  title: _propTypes.default.string
};
var _default = exports["default"] = Paginator;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/PopoverField/PopoverField.js":
/*!**************************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/PopoverField/PopoverField.js ***!
  \**************************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _Button = _interopRequireDefault(__webpack_require__(/*! components/Button/Button */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Button/Button.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const PopoverField = _props => {
  const defaultProps = {
    data: {},
    className: '',
    buttonClassName: '',
    popoverClassName: '',
    buttonSize: 'xl',
    toggleCallback: () => {}
  };
  const props = {
    ...defaultProps,
    ..._props
  };
  const [isOpen, setIsOpen] = (0, _react.useState)(false);
  const wrapper = (0, _react.useRef)(null);
  const callbackPending = (0, _react.useRef)(false);
  const propsRef = (0, _react.useRef)(props);
  propsRef.current = props;
  (0, _react.useEffect)(() => {
    if (callbackPending.current) {
      callbackPending.current = false;
      propsRef.current.toggleCallback();
    }
  }, [isOpen]);
  const getPlacement = () => {
    const placement = props.data.placement;
    return placement || 'bottom';
  };
  const getContainer = () => {
    if (props.container) {
      return props.container;
    }
    return wrapper.current;
  };
  const toggle = () => {
    window.setTimeout(() => {
      callbackPending.current = true;
      setIsOpen(!isOpen);
    }, 0);
  };
  const getButtonIcon = () => {
    if (props.buttonIcon) {
      return props.buttonIcon;
    }
    if (props.title) {
      return undefined;
    }
    return 'dot-3';
  };
  const placement = getPlacement();
  const buttonClasses = (0, _classnames.default)({
    btn: true,
    'btn-secondary': true,
    [props.className]: true,
    [props.buttonClassName]: true,
    'btn--no-text': !props.title,
    [`btn--icon-${props.buttonSize}`]: !props.title
  });
  const buttonProps = {
    id: props.id,
    type: 'button',
    className: buttonClasses,
    onClick: toggle,
    title: props.data.buttonTooltip,
    icon: getButtonIcon()
  };
  const wrapperClasses = (0, _classnames.default)({
    [props.className]: true,
    'popover-container': true,
    'popover-field': true
  });
  return _react.default.createElement("div", {
    className: wrapperClasses,
    ref: wrapper
  }, _react.default.createElement(_Button.default, buttonProps, props.title), _react.default.createElement(_reactstrap.Popover, {
    id: `${props.id}_Popover`,
    placement: placement,
    isOpen: isOpen,
    target: props.id,
    toggle: toggle,
    className: props.popoverClassName,
    container: getContainer()
  }, _react.default.createElement(_reactstrap.PopoverHeader, null, props.data.popoverTitle), _react.default.createElement(_reactstrap.PopoverBody, null, props.children)));
};
PopoverField.propTypes = {
  id: _propTypes.default.string.isRequired,
  title: _propTypes.default.any,
  container: _propTypes.default.any,
  className: _propTypes.default.string,
  buttonClassName: _propTypes.default.string,
  buttonIcon: _propTypes.default.string,
  popoverClassName: _propTypes.default.string,
  buttonSize: _propTypes.default.oneOf(['sm', 'md', 'large', 'xl']),
  data: _propTypes.default.oneOfType([_propTypes.default.array, _propTypes.default.shape({
    popoverTitle: _propTypes.default.string,
    buttonTooltip: _propTypes.default.string,
    placement: _propTypes.default.oneOf(['top', 'bottom', 'left', 'right'])
  })]),
  toggleCallback: _propTypes.default.func
};
var _default = exports["default"] = PopoverField;

/***/ }),

/***/ "./client/src/components/PopoverOptionSet/PopoverOptionSet.js":
/*!********************************************************************!*\
  !*** ./client/src/components/PopoverOptionSet/PopoverOptionSet.js ***!
  \********************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _Button = _interopRequireDefault(__webpack_require__(/*! components/Button/Button */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Button/Button.js"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const PopoverOptionSet = _props => {
  const defaultProps = {
    searchPlaceholder: _i18n.default._t('PopoverOptionSet.SEARCH_PLACEHOLDER', 'Search'),
    onSearch: (query, buttons) => buttons.filter(({
      content
    }) => content.toLowerCase().includes(query.toLowerCase())),
    disableSearch: false,
    ButtonComponent: _Button.default,
    PopoverComponent: _reactstrap.Popover,
    className: 'popover-option-set',
    searchClassName: 'popover-option-set__search',
    searchInputClassName: 'popover-option-set__search-input',
    clearButtonClassName: 'popover-option-set__search-clear btn btn-link',
    buttonContainerClassName: 'popover-option-set__button-container',
    emptyResultClassName: 'popover-option-set__no-results',
    buttonClassName: 'popover-option-set__button'
  };
  const props = {
    ...defaultProps,
    ..._props
  };
  const [searchValue, setSearchValue] = (0, _react.useState)('');
  const handleSearchValueClear = () => {
    setSearchValue('');
  };
  const focusOnTargetElement = () => {
    if (props.target) {
      const el = _reactstrap.Util.getTarget(props.target);
      if (el) {
        el.focus();
      }
    }
  };
  const doToggle = focusOnTarget => {
    props.toggle();
    handleSearchValueClear();
    if (focusOnTarget) {
      focusOnTargetElement();
    }
  };
  const handleToggle = () => {
    doToggle(false);
  };
  const handleSearchValueChange = event => {
    setSearchValue(event.target.value);
  };
  const handleKeyDown = event => {
    if (event.key === 'Escape') {
      doToggle(true);
    }
  };
  const renderSearchValueClearLink = () => {
    if (searchValue.length === 0) {
      return null;
    }
    return _react.default.createElement("button", {
      className: (0, _classnames.default)(props.clearButtonClassName),
      onClick: handleSearchValueClear
    }, _i18n.default._t('PopoverOptionSet.CLEAR', 'Clear'));
  };
  const renderSearchBox = () => {
    if (props.disableSearch) {
      return null;
    }
    return _react.default.createElement(_reactstrap.InputGroup, {
      className: (0, _classnames.default)(props.searchClassName)
    }, _react.default.createElement(_reactstrap.Input, {
      autoFocus: true,
      className: (0, _classnames.default)(props.searchInputClassName),
      onChange: handleSearchValueChange,
      placeholder: props.searchPlaceholder,
      type: "text",
      value: searchValue
    }), renderSearchValueClearLink());
  };
  const renderOptionButtons = () => {
    let buttonsToRender = props.buttons;
    if (searchValue.length !== 0) {
      buttonsToRender = props.onSearch(searchValue, buttonsToRender);
    }
    if (buttonsToRender.length === 0) {
      return _react.default.createElement("div", {
        className: (0, _classnames.default)(props.buttonContainerClassName)
      }, _react.default.createElement("div", {
        className: (0, _classnames.default)(props.emptyResultClassName)
      }, _i18n.default._t('PopoverOptionSet.NO_RESULTS', 'No results found')));
    }
    return _react.default.createElement("div", {
      className: (0, _classnames.default)(props.buttonContainerClassName)
    }, buttonsToRender.map(button => _react.default.createElement(props.ButtonComponent, _extends({}, button.buttonProps, {
      className: (0, _classnames.default)(button.className, props.buttonClassName),
      key: button.key,
      onClick: button.onClick,
      icon: button.icon
    }), button.content)));
  };
  return _react.default.createElement(props.PopoverComponent, {
    className: (0, _classnames.default)(props.className),
    container: props.container,
    hideArrow: true,
    isOpen: props.isOpen,
    onKeyDown: handleKeyDown,
    placement: props.placement,
    target: props.target,
    toggle: handleToggle,
    trigger: "legacy"
  }, renderSearchBox(), renderOptionButtons());
};
PopoverOptionSet.propTypes = {
  buttons: _propTypes.default.arrayOf(_propTypes.default.shape({
    key: _propTypes.default.string.isRequired,
    content: _propTypes.default.node.isRequired,
    onClick: _propTypes.default.func.isRequired,
    className: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.object, _propTypes.default.arrayOf(_propTypes.default.string)]),
    buttonProps: _propTypes.default.object
  })).isRequired,
  onSearch: _propTypes.default.func,
  container: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.elementType]),
  isOpen: _propTypes.default.bool.isRequired,
  placement: _propTypes.default.string,
  target: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.elementType]).isRequired,
  toggle: _propTypes.default.func.isRequired,
  searchPlaceholder: _propTypes.default.string,
  disableSearch: _propTypes.default.bool,
  ButtonComponent: _propTypes.default.oneOfType([_propTypes.default.object, _propTypes.default.func]),
  PopoverComponent: _propTypes.default.oneOfType([_propTypes.default.object, _propTypes.default.func]),
  className: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.array, _propTypes.default.object]),
  searchClassName: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.array, _propTypes.default.object]),
  searchInputClassName: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.array, _propTypes.default.object]),
  clearButtonClassName: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.array, _propTypes.default.object]),
  buttonContainerClassName: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.array, _propTypes.default.object]),
  emptyResultClassName: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.array, _propTypes.default.object]),
  buttonClassName: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.array, _propTypes.default.object])
};
var _default = exports["default"] = PopoverOptionSet;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Preview/Preview.js":
/*!****************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Preview/Preview.js ***!
  \****************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _Injector = __webpack_require__(/*! lib/Injector */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/Injector.js");
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _ActionMenu = _interopRequireDefault(__webpack_require__(/*! ../ActionMenu/ActionMenu */ "./client/src/components/ActionMenu/ActionMenu.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const Preview = ({
  className = 'flexbox-area-grow fill-height',
  itemLinks,
  itemId,
  onBack,
  moreActions,
  ViewModeComponent
}) => {
  const [frameLoaded, setFrameLoaded] = (0, _react.useState)(false);
  let previewUrl = null;
  let previewType = '';
  if (itemLinks && itemLinks.preview) {
    if (itemLinks.preview.Stage) {
      previewUrl = itemLinks.preview.Stage.href;
      previewType = itemLinks.preview.Stage.type;
    } else if (itemLinks.preview.Live) {
      previewUrl = itemLinks.preview.Live.href;
      previewType = itemLinks.preview.Live.type;
    }
  }
  (0, _react.useEffect)(() => {
    setFrameLoaded(false);
  }, [previewUrl]);
  const setFrameLoadedState = (loaded = true) => {
    setFrameLoaded(loaded);
  };
  const handleBackClick = event => {
    if (typeof onBack === 'function') {
      event.preventDefault();
      onBack(event);
    }
  };
  const buildToolbarButtons = () => {
    const toolbarButtons = [];
    if (itemLinks && itemLinks.edit) {
      const editUrl = itemLinks.edit.href;
      toolbarButtons.push(_react.default.createElement("a", {
        key: "edit",
        href: editUrl,
        className: "btn btn-outline-secondary"
      }, _react.default.createElement("span", {
        className: "font-icon-edit btn__icon",
        "aria-hidden": "true"
      }), _react.default.createElement("span", {
        className: "btn__title"
      }, _i18n.default._t('Admin.EDIT', 'Edit'))));
    }
    return toolbarButtons;
  };
  const renderMoreActions = () => {
    if (!moreActions || moreActions.length === 0) {
      return null;
    }
    return _react.default.createElement(_ActionMenu.default, null, moreActions);
  };
  const renderBody = () => {
    if (!itemId) {
      return _react.default.createElement("div", {
        className: "preview__overlay"
      }, _react.default.createElement("h3", {
        className: "preview__overlay-text"
      }, _i18n.default._t('Admin.NO_PREVIEW', 'No preview available.')));
    }
    if (!previewUrl) {
      return _react.default.createElement("div", {
        className: "preview__overlay"
      }, _react.default.createElement("h3", {
        className: "preview__overlay-text"
      }, _i18n.default._t('Admin.NO_ITEM_PREVIEW', 'There is no preview available for this item.')));
    }
    if (previewType && previewType.indexOf('image/') === 0) {
      return _react.default.createElement("div", {
        className: "preview__file-container panel--scrollable"
      }, _react.default.createElement("img", {
        alt: previewUrl,
        className: "preview__file--fits-space",
        src: previewUrl
      }));
    }
    return _react.default.createElement("iframe", {
      style: {
        visibility: frameLoaded ? 'visible' : 'hidden'
      },
      className: "flexbox-area-grow preview__iframe",
      src: previewUrl,
      onLoad: setFrameLoadedState
    });
  };
  const classNameValue = (0, _classnames.default)('preview', className);
  return _react.default.createElement("div", {
    className: classNameValue
  }, renderBody(), _react.default.createElement("div", {
    className: "toolbar toolbar--south"
  }, _react.default.createElement("div", {
    className: "btn-toolbar"
  }, buildToolbarButtons(), _react.default.createElement(ViewModeComponent, {
    id: "view-mode-toggle-in-preview-nb",
    area: "preview"
  }), renderMoreActions())));
};
exports.Component = Preview;
Preview.propTypes = {
  className: _propTypes.default.string,
  itemLinks: _propTypes.default.object,
  itemId: _propTypes.default.number,
  onBack: _propTypes.default.func,
  moreActions: _propTypes.default.arrayOf(_propTypes.default.element),
  ViewModeComponent: _propTypes.default.elementType
};
var _default = exports["default"] = (0, _Injector.inject)(['ViewModeToggle'], ViewModeToggle => ({
  ViewModeComponent: ViewModeToggle
}), () => 'Admin.Preview')(Preview);

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/ResizeAware/ResizeAware.js":
/*!************************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/ResizeAware/ResizeAware.js ***!
  \************************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = __webpack_require__(/*! react */ "./node_modules/react/index.js");
var _resizeObserverPolyfill = _interopRequireDefault(__webpack_require__(/*! resize-observer-polyfill */ "./node_modules/resize-observer-polyfill/dist/ResizeObserver.es.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const ResizeAware = ({
  children,
  onlyEvent,
  component = 'div',
  onResize,
  widthPropName = 'width',
  heightPropName = 'height',
  ...props
}) => {
  const [sizes, setSizes] = (0, _react.useState)({
    width: undefined,
    height: undefined
  });
  const onResizeRef = (0, _react.useRef)(onResize);
  (0, _react.useEffect)(() => {
    onResizeRef.current = onResize;
  }, [onResize]);
  const observerRef = (0, _react.useRef)(null);
  const handleResize = (0, _react.useCallback)(newSizes => {
    setSizes(prevSizes => {
      if (prevSizes.width === newSizes.width && prevSizes.height === newSizes.height) {
        return prevSizes;
      }
      return {
        width: newSizes.width,
        height: newSizes.height
      };
    });
    if (onResizeRef.current) {
      onResizeRef.current(newSizes);
    }
  }, []);
  const handleNode = (0, _react.useCallback)(node => {
    if (observerRef.current) {
      observerRef.current.disconnect();
      observerRef.current = null;
    }
    if (node) {
      observerRef.current = new _resizeObserverPolyfill.default(entries => {
        entries.forEach(entry => {
          const {
            width,
            height
          } = entry.contentRect;
          handleResize({
            width,
            height
          });
        });
      });
      observerRef.current.observe(node);
      const initialSizes = {
        width: node.offsetWidth,
        height: node.offsetHeight
      };
      handleResize(initialSizes);
    }
  }, [handleResize]);
  (0, _react.useEffect)(() => () => {
    if (observerRef.current) {
      observerRef.current.disconnect();
    }
  }, []);
  const hasCustomComponent = typeof component !== 'string';
  const widthProp = widthPropName;
  const heightProp = heightPropName;
  const childSizes = {
    [widthProp]: sizes.width,
    [heightProp]: sizes.height
  };
  return (0, _react.createElement)(component, {
    [hasCustomComponent ? 'getRef' : 'ref']: handleNode,
    ...(hasCustomComponent && childSizes),
    ...props
  }, typeof children === 'function' ? children({
    width: sizes.width,
    height: sizes.height
  }) : _react.Children.map(children, child => (0, _react.isValidElement)(child) ? (0, _react.cloneElement)(child, !onlyEvent ? childSizes : null) : child));
};
ResizeAware.propTypes = {
  component: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.elementType]),
  onResize: _propTypes.default.func,
  widthPropName: _propTypes.default.string,
  heightPropName: _propTypes.default.string
};
var _default = exports["default"] = ResizeAware;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Search/Search.js":
/*!**************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Search/Search.js ***!
  \**************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
exports.hasFilters = hasFilters;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reactRedux = __webpack_require__(/*! react-redux */ "./node_modules/react-redux/dist/cjs/index.js");
var _redux = __webpack_require__(/*! redux */ "./node_modules/redux/dist/cjs/redux.cjs");
var schemaActions = _interopRequireWildcard(__webpack_require__(/*! state/schema/SchemaActions */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/schema/SchemaActions.js"));
var _reduxForm = __webpack_require__(/*! redux-form */ "./node_modules/redux-form/es/index.js");
var _immutable = __webpack_require__(/*! redux-form/lib/immutable */ "./node_modules/redux-form/lib/immutable.js");
var _getIn = _interopRequireDefault(__webpack_require__(/*! redux-form/lib/structure/plain/getIn */ "./node_modules/redux-form/lib/structure/plain/getIn.js"));
var _getFormState = _interopRequireDefault(__webpack_require__(/*! lib/getFormState */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/getFormState.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _Focusedzone = _interopRequireDefault(__webpack_require__(/*! ../Focusedzone/Focusedzone */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Focusedzone/Focusedzone.js"));
var _SearchBox = _interopRequireDefault(__webpack_require__(/*! ./SearchBox */ "./client/src/components/Search/SearchBox.js"));
var _SearchForm = _interopRequireDefault(__webpack_require__(/*! ./SearchForm */ "./client/src/components/Search/SearchForm.js"));
var _SearchToggle = _interopRequireDefault(__webpack_require__(/*! ./SearchToggle */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Search/SearchToggle.js"));
var _mapFormSchemaToTags = _interopRequireDefault(__webpack_require__(/*! ./utilities/mapFormSchemaToTags */ "./client/src/components/Search/utilities/mapFormSchemaToTags.js"));
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const DISPLAY = {
  NONE: 'NONE',
  VISIBLE: 'VISIBLE',
  EXPANDED: 'EXPANDED'
};
const BEHAVIOR = {
  NONE: 'NONE',
  HIDEABLE: 'HIDEABLE',
  TOGGLABLE: 'TOGGLABLE'
};
function hasFilters(filters) {
  return filters && Object.keys(filters).length > 0;
}
const Search = _props => {
  const {
    onSearch,
    onHide,
    id,
    display = DISPLAY.VISIBLE,
    formSchemaUrl,
    filters = {},
    formData = {},
    placeholder = _i18n.default._t('Admin.SEARCH', 'Search'),
    displayBehavior = BEHAVIOR.NONE,
    term = '',
    name = 'searchTerm',
    filterPrefix = '',
    forceFilters = false,
    formIsDirty,
    identifier = 'Admin.SearchForm',
    schemaName,
    tagData,
    actions,
    addFilterPrefix = false
  } = _props;
  const props = {
    ..._props,
    display,
    filters,
    formData,
    placeholder,
    displayBehavior,
    term,
    name,
    filterPrefix,
    forceFilters,
    identifier,
    addFilterPrefix
  };
  const containerRef = (0, _react.useRef)(null);
  const termInit = term || filters && filters[`${filterPrefix}${name}`] || '';
  const [displayState, setDisplayState] = (0, _react.useState)(display);
  const [searchText, setSearchText] = (0, _react.useState)(termInit);
  const [initialSearchText, setInitialSearchText] = (0, _react.useState)(termInit);
  const [forceLoadForm, setForceLoadForm] = (0, _react.useState)(false);
  const setOverrides = propsArg => {
    if (propsArg && (!hasFilters(propsArg.filters) || formSchemaUrl !== propsArg.formSchemaUrl)) {
      const schemaUrl = propsArg && propsArg.formSchemaUrl || formSchemaUrl;
      if (schemaUrl) {
        actions.schema.setSchemaStateOverrides(schemaUrl, null);
      }
    }
    if (propsArg && hasFilters(propsArg.filters) && propsArg.formSchemaUrl) {
      const filtersArg = propsArg.filters || {};
      const overrides = {
        fields: Object.keys(filtersArg).map(mapName => {
          const value = filtersArg[mapName];
          return {
            name: mapName,
            value
          };
        })
      };
      actions.schema.setSchemaStateOverrides(propsArg.formSchemaUrl, overrides);
    }
  };
  const getData = (ignoreSearchTerm = false) => {
    const data = {};
    Object.keys(formData).forEach(key => {
      const value = formData[key];
      if (value) {
        data[key] = value;
        if (key.substring(key.length - 2) === 'ID' && typeof value === 'object' && value.hasOwnProperty('value')) {
          data[key] = value.value;
        }
      }
    });
    if (!ignoreSearchTerm && searchText && typeof formData[`${filterPrefix}${name}`] === 'undefined') {
      data[`${filterPrefix}${name}`] = searchText.trim();
    }
    return data;
  };
  const handleChange = event => {
    const value = event.target.value;
    if (searchText !== value) {
      setSearchText(value);
    }
    if (typeof formData[`${filterPrefix}${name}`] !== 'undefined') {
      actions.reduxForm.change(schemaName, `${filterPrefix}${name}`, value);
    }
  };
  const focusInput = () => {
    if (displayState === DISPLAY.NONE) {
      return;
    }
    const container = containerRef.current;
    if (!container) {
      return;
    }
    const input = container.querySelector('.search-box__content-field');
    if (input !== document.activeElement) {
      input.focus();
      if (input.select) {
        input.select();
      }
    }
  };
  const focusFirstFormField = (filter = 'input:not([type=hidden]), textarea, select, button') => {
    if (displayState !== DISPLAY.EXPANDED) {
      return;
    }
    const container = containerRef.current;
    if (!container) {
      return;
    }
    const form = container.querySelector('.search-form');
    if (!form) {
      return;
    }
    const input = form.querySelector(filter);
    if (input) {
      input.focus();
      if (input.select) {
        input.select();
      }
    }
  };
  const clearFormData = propsArg => {
    if (searchText !== '') {
      setSearchText('');
    }
    const formSchemaUrlArg = propsArg && propsArg.formSchemaUrl || formSchemaUrl;
    if (formSchemaUrlArg) {
      const identifierArg = propsArg && propsArg.identifier || identifier;
      actions.schema.setSchemaStateOverrides(formSchemaUrlArg, {
        fields: []
      });
      actions.reduxForm.reset(identifierArg);
    }
  };
  const doSearch = (overrides = {}) => {
    const searchData = {};
    const fieldData = getData();
    Object.entries(fieldData).forEach(([key, value]) => {
      let newKey = key;
      let newValue = value;
      if (overrides.hasOwnProperty(key)) {
        newValue = overrides[key];
      }
      if (filterPrefix.length > 0 && key.startsWith(filterPrefix)) {
        newKey = key.substring(filterPrefix.length);
      }
      if (!filterPrefix.length > 0 || key !== name || typeof fieldData[`${filterPrefix}${name}`] === 'undefined') {
        searchData[newKey] = newValue;
      }
    });
    const searchTextData = searchData[name] || '';
    if (displayState !== DISPLAY.VISIBLE || initialSearchText !== searchTextData || searchText !== searchTextData) {
      setDisplayState(DISPLAY.VISIBLE);
      setInitialSearchText(searchTextData);
      setSearchText(searchTextData);
    }
    onSearch(searchData);
  };
  const clearFormFilter = key => {
    const tagItem = tagData[key];
    const clearables = {
      [key]: undefined
    };
    actions.reduxForm.change(schemaName, key, '');
    setOverrides({
      ...props,
      filters: {
        ...filters,
        [key]: undefined
      }
    });
    if (Array.isArray(tagItem.linkedFields)) {
      tagItem.linkedFields.forEach(linkFieldkey => {
        clearables[linkFieldkey] = undefined;
      });
    }
    doSearch(clearables);
  };
  const expand = () => {
    if (displayState !== DISPLAY.EXPANDED) {
      setDisplayState(DISPLAY.EXPANDED);
    }
  };
  const focusFormFilter = key => {
    const tagItem = tagData[key];
    const selector = tagItem.focusSelector || `[name=${key}]`;
    expand();
    setTimeout(() => focusFirstFormField(selector), 50);
  };
  const clearSearchBox = () => {
    clearFormData();
    focusInput();
  };
  const hide = () => {
    clearSearchBox();
    if (onHide) {
      onHide();
    } else if (displayState !== DISPLAY.NONE) {
      setDisplayState(DISPLAY.NONE);
    }
  };
  const show = () => {
    setForceLoadForm(true);
    if (displayState !== DISPLAY.VISIBLE) {
      setDisplayState(DISPLAY.VISIBLE);
    }
    if (typeof formData[name] !== 'undefined') {
      actions.reduxForm.change(schemaName, name, searchText);
    }
  };
  const onClickOut = evt => {
    const buttonEl = evt.target;
    const $componentEl = window.jQuery(containerRef.current);
    const filterButtonClicked = buttonEl.matches('#filters-button, .font-icon-search, .filter-open');
    if (filterButtonClicked && $componentEl.is(':visible')) {
      const buttonGridField = window.jQuery(buttonEl).closest('.grid-field');
      const componentGridField = $componentEl.closest('.grid-field');
      if (buttonGridField.length > 0 && componentGridField.length > 0) {
        if (buttonGridField[0] === componentGridField[0]) {
          show();
        }
      } else {
        show();
      }
    }
  };
  const toggle = () => {
    switch (displayState) {
      case DISPLAY.VISIBLE:
        expand();
        setTimeout(focusFirstFormField, 50);
        break;
      case DISPLAY.EXPANDED:
        show();
        break;
      default:
    }
  };
  const searchTermIsDirty = () => searchText.trim() !== initialSearchText.trim();
  const clearFilters = () => {
    clearFormData();
    focusFirstFormField();
  };
  const formatTagData = () => {
    const tagDataCopy = Object.assign({}, tagData);
    const nameKey = `${filterPrefix}${name}`;
    if (tagDataCopy && tagDataCopy[nameKey]) {
      delete tagDataCopy[nameKey];
    }
    return tagDataCopy ? Object.values(tagDataCopy).map(({
      key,
      label,
      value
    }) => ({
      key,
      label,
      value
    })) : [];
  };
  if (displayState === DISPLAY.NONE) {
    if (displayBehavior === BEHAVIOR.TOGGLABLE) {
      return _react.default.createElement(_SearchToggle.default, {
        onToggle: show
      });
    }
    return _react.default.createElement("div", null);
  }
  const passBackContainer = container => {
    containerRef.current = container;
  };
  (0, _react.useEffect)(() => {
    setOverrides(props);
    return () => setOverrides();
  }, []);
  const formId = `${id}_ExtraFields`;
  const expanded = displayState === DISPLAY.EXPANDED;
  const hideable = [BEHAVIOR.HIDEABLE, BEHAVIOR.TOGGLABLE].includes(displayBehavior);
  const dirty = formIsDirty || searchTermIsDirty();
  const data = getData();
  const clearable = Object.keys(data).length > 0;
  return _react.default.createElement(_Focusedzone.default, {
    onClickOut: onClickOut,
    className: "search",
    passBackContainer: passBackContainer
  }, _react.default.createElement(_SearchBox.default, _extends({}, props, {
    name: `SearchBox__${name}`,
    onChange: handleChange,
    onSearch: doSearch,
    onToggleFilter: toggle,
    onHideFilter: show,
    onHide: hide,
    onClear: clearSearchBox,
    searchText: searchText,
    hideable: hideable,
    expanded: expanded,
    id: `${id}_searchbox`,
    showFilters: Boolean(forceFilters || formSchemaUrl),
    dirty: dirty,
    clearable: clearable,
    onTagDelete: clearFormFilter,
    onTagClick: focusFormFilter,
    tagData: formatTagData()
  }), _react.default.createElement(_SearchForm.default, {
    id: formId,
    identifier: identifier,
    expanded: expanded,
    forceLoadForm: forceLoadForm,
    formSchemaUrl: formSchemaUrl,
    onSearch: doSearch,
    onClear: clearFilters,
    clearable: clearable
  })));
};
exports.Component = Search;
Search.propTypes = {
  onSearch: _propTypes.default.func,
  onHide: _propTypes.default.func,
  id: _propTypes.default.string.isRequired,
  display: _propTypes.default.oneOf(Object.values(DISPLAY)),
  formSchemaUrl: _propTypes.default.string,
  filters: _propTypes.default.object,
  addFilterPrefix: _propTypes.default.bool,
  formData: _propTypes.default.object,
  placeholder: _propTypes.default.string,
  displayBehavior: _propTypes.default.oneOf(Object.values(BEHAVIOR)),
  term: _propTypes.default.string,
  name: _propTypes.default.string,
  filterPrefix: _propTypes.default.string,
  forceFilters: _propTypes.default.bool,
  formIsDirty: _propTypes.default.bool,
  identifier: _propTypes.default.string,
  schemaName: _propTypes.default.string,
  tagHandlers: _propTypes.default.object,
  borders: _propTypes.default.shape({
    top: _propTypes.default.bool,
    right: _propTypes.default.bool,
    bottom: _propTypes.default.bool,
    left: _propTypes.default.bool
  })
};
function mapStateToProps(state, ownProps) {
  let filters = ownProps.filters;
  if (ownProps.addFilterPrefix && ownProps.filterPrefix && hasFilters(ownProps.filters)) {
    filters = Object.fromEntries(Object.entries(ownProps.filters).map(([key, value]) => [`${ownProps.filterPrefix}${key}`, value]));
  }
  const schema = state.form.formSchemas[ownProps.formSchemaUrl];
  if (!schema || !schema.name) {
    return {
      formData: {}
    };
  }
  const schemaName = schema.name;
  const form = (0, _getIn.default)((0, _getFormState.default)(state), schemaName);
  const formData = form && form.values || {};
  const tagData = (0, _mapFormSchemaToTags.default)(schema, filters, ownProps.tagHandlers || {});
  const formIsDirty = (0, _immutable.isDirty)(schemaName, _getFormState.default)(state);
  return {
    filters,
    formData,
    formIsDirty,
    schemaName,
    tagData
  };
}
function mapDispatchToProps(dispatch) {
  return {
    actions: {
      schema: (0, _redux.bindActionCreators)(schemaActions, dispatch),
      reduxForm: (0, _redux.bindActionCreators)({
        reset: _reduxForm.reset,
        initialize: _reduxForm.initialize,
        change: _reduxForm.change
      }, dispatch)
    }
  };
}
var _default = exports["default"] = (0, _reactRedux.connect)(mapStateToProps, mapDispatchToProps)(Search);

/***/ }),

/***/ "./client/src/components/Search/SearchBox.js":
/*!***************************************************!*\
  !*** ./client/src/components/Search/SearchBox.js ***!
  \***************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _Button = _interopRequireDefault(__webpack_require__(/*! components/Button/Button */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Button/Button.js"));
var _CompactTagList = _interopRequireDefault(__webpack_require__(/*! components/Tag/CompactTagList */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Tag/CompactTagList.js"));
var _ResizeAware = _interopRequireDefault(__webpack_require__(/*! components/ResizeAware/ResizeAware */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/ResizeAware/ResizeAware.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _TagPropType = _interopRequireDefault(__webpack_require__(/*! ../Tag/TagPropType */ "./client/src/components/Tag/TagPropType.js"));
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const defaultBorders = {
  top: false,
  right: false,
  bottom: true,
  left: true
};
const SearchBox = ({
  onSearch,
  onToggleFilter,
  onHideFilter,
  onChange,
  onHide,
  onTagDelete,
  onTagClick,
  placeholder = _i18n.default._t('Admin.SEARCH', 'Search'),
  expanded,
  formId,
  id,
  searchText,
  hideable,
  showFilters,
  name,
  dirty,
  clearable,
  tagData = [],
  borders = defaultBorders,
  children
}) => {
  const [hasFocus, setHasFocus] = (0, _react.useState)(false);
  const [width, setWidthState] = (0, _react.useState)(window.innerWidth - 180 - 55);
  const [tagWidth, setTagWidth] = (0, _react.useState)(0);
  const nodeRef = (0, _react.useRef)(null);
  const isFirstRender = (0, _react.useRef)(true);
  const getComponentWidth = () => {
    if (!nodeRef.current) {
      return 0;
    }
    return nodeRef.current.getBoundingClientRect().width;
  };
  const setWidth = newWidth => {
    setWidthState(newWidth);
  };
  const onResize = dimension => {
    setWidth(dimension.width);
  };
  const onTagListResize = dimensions => {
    setTagWidth(dimensions.width);
  };
  const calculateInputLeftPadding = () => {
    const existingPadding = width > 576 ? 55 : 20;
    return tagWidth + existingPadding;
  };
  const calculateInputRightPadding = () => width < 576 ? 121 : 264;
  const calculateSpaceForTags = () => {
    let calculatedWidth = width;
    calculatedWidth -= 150;
    calculatedWidth = calculatedWidth - 55 - 52;
    if (hideable) {
      calculatedWidth -= 52;
    }
    if (showFilters) {
      calculatedWidth -= 52;
    }
    calculatedWidth = Math.max(calculatedWidth, 0);
    return calculatedWidth;
  };
  const focusOnLastTag = () => {
    if (!nodeRef.current) {
      return;
    }
    const lastTag = nodeRef.current.querySelector('.compact-tag-list__visible .tag:last-child');
    if (lastTag) {
      lastTag.focus();
    }
  };
  const handleKeyDown = event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      onSearch();
    } else if (event.target.selectionStart === 0 && (event.key === 'ArrowLeft' || event.key === 'Backspace' && event.target.selectionEnd - event.target.selectionStart === 0)) {
      event.preventDefault();
      focusOnLastTag();
    }
  };
  const handleFocus = () => {
    if (!hasFocus) {
      setHasFocus(true);
    }
    if (onHideFilter) {
      onHideFilter();
    }
  };
  const handleBlur = () => {
    if (hasFocus) {
      setHasFocus(false);
    }
  };
  const focusOnInput = () => {
    if (!nodeRef.current) {
      return;
    }
    const input = nodeRef.current.querySelector('input');
    if (input) {
      input.focus();
    }
  };
  const renderInput = () => {
    const style = {
      paddingLeft: `${calculateInputLeftPadding()}px`,
      paddingRight: `${calculateInputRightPadding()}px`
    };
    const mergedBorders = Object.assign({}, defaultBorders, borders);
    const classe = 'search-box__content-field';
    const classeNames = (0, _classnames.default)('form-control', classe, {
      [`${classe}--top-border`]: mergedBorders.top,
      [`${classe}--right-border`]: mergedBorders.right,
      [`${classe}--bottom-border`]: mergedBorders.bottom,
      [`${classe}--left-border`]: mergedBorders.left
    });
    return _react.default.createElement("input", {
      "aria-labelledby": `${id}_label`,
      type: "search",
      name: name,
      placeholder: placeholder,
      className: classeNames,
      onKeyDown: handleKeyDown,
      onChange: onChange,
      onFocus: handleFocus,
      onBlur: handleBlur,
      value: searchText,
      id: id,
      autoFocus: true,
      style: style
    });
  };
  const renderTags = () => _react.default.createElement("div", {
    className: "search-box__tags"
  }, _react.default.createElement(_ResizeAware.default, {
    onResize: onTagListResize
  }, _react.default.createElement(_CompactTagList.default, {
    onTagDelete: onTagDelete,
    onTagClick: onTagClick,
    onHolderFocus: focusOnInput,
    tags: tagData,
    onSummary: onToggleFilter,
    maxSize: calculateSpaceForTags(),
    deletable: true
  })));
  const renderEnterHint = () => _react.default.createElement("div", {
    role: "presentation",
    className: "search-box__enter",
    onClick: e => {
      e.stopPropagation();
      e.preventDefault();
      onSearch();
    }
  }, _i18n.default._t('Admin.ENTER', 'Enter'), "\xA0\u21B5");
  const renderFilterButton = () => {
    const classes = (0, _classnames.default)('btn--icon', 'search-box__filter-trigger', width < 576 ? 'search-box--no-label' : '', {
      collapsed: !expanded
    });
    const spanClass = width < 576 ? 'visually-hidden' : '';
    return _react.default.createElement(_Button.default, {
      "aria-expanded": expanded,
      "aria-controls": formId,
      "aria-label": _i18n.default._t('Admin.ADVANCED', 'Advanced'),
      onClick: onToggleFilter,
      className: classes,
      title: _i18n.default._t('Admin.ADVANCED', 'Advanced'),
      icon: "caret-down-two"
    }, _react.default.createElement("span", {
      className: spanClass
    }, _i18n.default._t('Admin.SEARCH_OPTIONS', 'Search options')));
  };
  const renderHideButton = () => _react.default.createElement(_Button.default, {
    onClick: onHide,
    title: _i18n.default._t('Admin.CLOSE_SEARCH', 'Close search'),
    "aria-label": _i18n.default._t('Admin.CLOSE_SEARCH', 'Close search'),
    className: "btn--no-text btn--icon-lg search-box__cancel",
    icon: "cancel",
    "aria-controls": id,
    "aria-expanded": "true"
  });
  (0, _react.useEffect)(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const componentWidth = getComponentWidth();
    setWidth(componentWidth);
  });
  const searchClasses = (0, _classnames.default)('search-box', {
    'search-box--hideable': hideable,
    'search-box--not-hideable': !hideable,
    'search-box--has-focus': hasFocus,
    'search-box--has-not-focus': !hasFocus,
    'search-box--has-filters': showFilters,
    'search-box--has-not-filters': !showFilters,
    'search-box--compact': width < 576,
    'search-box--expanded': expanded
  });
  const showEnter = (dirty || !clearable) && hasFocus;
  return _react.default.createElement("div", {
    className: searchClasses,
    ref: nodeRef
  }, _react.default.createElement(_ResizeAware.default, {
    onResize: onResize
  }, _react.default.createElement("div", {
    className: "search-box__group"
  }, _react.default.createElement(_reactstrap.Label, {
    for: id,
    id: `${id}_label`,
    hidden: true
  }, _i18n.default._t('Admin.SEARCH', 'Search')), _react.default.createElement("div", {
    className: "icon font-icon-search",
    "aria-hidden": "true"
  }), renderTags(), renderInput(), showEnter && renderEnterHint(), showFilters && renderFilterButton(), children, hideable && renderHideButton())));
};
exports.Component = SearchBox;
SearchBox.propTypes = {
  onSearch: _propTypes.default.func,
  onToggleFilter: _propTypes.default.func,
  onHideFilter: _propTypes.default.func,
  onChange: _propTypes.default.func,
  onHide: _propTypes.default.func,
  onTagDelete: _propTypes.default.func,
  onTagClick: _propTypes.default.func,
  placeholder: _propTypes.default.string,
  expanded: _propTypes.default.bool,
  formId: _propTypes.default.string,
  id: _propTypes.default.string,
  searchText: _propTypes.default.string,
  hideable: _propTypes.default.bool,
  showFilters: _propTypes.default.bool,
  name: _propTypes.default.string,
  dirty: _propTypes.default.bool,
  clearable: _propTypes.default.bool,
  tagData: _propTypes.default.arrayOf(_TagPropType.default)
};
var _default = exports["default"] = SearchBox;

/***/ }),

/***/ "./client/src/components/Search/SearchForm.js":
/*!****************************************************!*\
  !*** ./client/src/components/Search/SearchForm.js ***!
  \****************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.Component = SearchForm;
exports["default"] = void 0;
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _FormBuilderLoader = _interopRequireDefault(__webpack_require__(/*! containers/FormBuilderLoader/FormBuilderLoader */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/containers/FormBuilderLoader/FormBuilderLoader.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function onEnter(callback) {
  return e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      callback();
    }
  };
}
function SearchForm({
  expanded,
  forceLoadForm = false,
  onSearch,
  onClear,
  formSchemaUrl,
  id,
  identifier,
  clearable
}) {
  const handleKeyDown = onEnter(onSearch);
  const loadForm = expanded || forceLoadForm;
  return _react.default.createElement(_reactstrap.Collapse, {
    id: id,
    isOpen: expanded,
    className: "search-form"
  }, _react.default.createElement("div", {
    className: "search-form__wrapper",
    onKeyDown: handleKeyDown
  }, loadForm && formSchemaUrl && _react.default.createElement(_FormBuilderLoader.default, {
    className: "no-change-track",
    formTag: "div",
    identifier: identifier,
    schemaUrl: formSchemaUrl,
    onSubmit: () => {
      onSearch();
      return Promise.resolve();
    }
  }), _react.default.createElement(_reactstrap.Button, {
    className: "search-form__submit",
    onClick: () => onSearch(),
    color: "primary",
    type: "button"
  }, _i18n.default._t('Admin.SEARCH', 'Search')), clearable && _react.default.createElement(_reactstrap.Button, {
    className: "search-form__clear",
    onClick: () => onClear()
  }, _i18n.default._t('Admin.CLEAR', 'Clear'))));
}
SearchForm.propTypes = {
  onSearch: _propTypes.default.func,
  onClear: _propTypes.default.func,
  expanded: _propTypes.default.bool,
  id: _propTypes.default.string.isRequired,
  formSchemaUrl: _propTypes.default.string,
  identifier: _propTypes.default.string,
  clearable: _propTypes.default.bool,
  forceLoadForm: _propTypes.default.bool
};
var _default = exports["default"] = SearchForm;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Search/SearchToggle.js":
/*!********************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Search/SearchToggle.js ***!
  \********************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _Button = _interopRequireDefault(__webpack_require__(/*! components/Button/Button */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Button/Button.js"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const label = _i18n.default._t('Admin.SHOW_SEARCH', 'Show search');
const toggleBtnClasses = toggled => (0, _classnames.default)('btn--no-text', 'search-toggle', 'btn--icon-lg', {
  'search-toggle__active': toggled
});
const SearchToggle = ({
  onToggle,
  toggled
}) => _react.default.createElement(_Button.default, {
  title: label,
  onClick: onToggle,
  className: toggleBtnClasses(toggled),
  icon: "search"
}, _react.default.createElement("span", {
  className: "visually-hidden"
}, label));
exports.Component = SearchToggle;
SearchToggle.propTypes = {
  onToggle: _propTypes.default.func,
  toggled: _propTypes.default.bool
};
var _default = exports["default"] = SearchToggle;

/***/ }),

/***/ "./client/src/components/Search/utilities/defaultTagHandlers.js":
/*!**********************************************************************!*\
  !*** ./client/src/components/Search/utilities/defaultTagHandlers.js ***!
  \**********************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _genericDateTagHandler = _interopRequireDefault(__webpack_require__(/*! ./genericDateTagHandler */ "./client/src/components/Search/utilities/genericDateTagHandler.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const selectTagHandler = (key, values, formSchema) => {
  if (!Array.isArray(values) || values.length === 0) {
    return false;
  }
  const fieldState = formSchema.state.fields.find(({
    name
  }) => name === key);
  if (fieldState && fieldState.source) {
    const labelValue = values.map(selectedValue => {
      const sourceEntry = fieldState.source.find(({
        value
      }) => value.toString() === selectedValue.toString());
      return sourceEntry && sourceEntry.title ? sourceEntry.title : selectedValue;
    }).join(', ');
    return labelValue || false;
  }
  return false;
};
const defaultTagHandlers = {
  Date: (0, _genericDateTagHandler.default)('ll'),
  Time: (0, _genericDateTagHandler.default)('LT'),
  Datetime: (0, _genericDateTagHandler.default)('lll'),
  Hidden: () => false,
  SingleSelect: (tag, field, formSchema) => {
    if (typeof tag.value === 'undefined') {
      return false;
    }
    const value = selectTagHandler(tag.key, [tag.value], formSchema);
    return value ? Object.assign({}, tag, {
      value
    }) : false;
  },
  Boolean: tag => {
    if (tag.value) {
      const {
        value,
        ...valuelessTag
      } = tag;
      return valuelessTag;
    }
    return false;
  },
  MultiSelect: (tag, field, formSchema) => {
    const value = selectTagHandler(tag.key, tag.value, formSchema);
    return value ? Object.assign({}, tag, {
      value
    }) : false;
  },
  default: tag => tag.value ? tag : false
};
var _default = exports["default"] = defaultTagHandlers;

/***/ }),

/***/ "./client/src/components/Search/utilities/genericDateTagHandler.js":
/*!*************************************************************************!*\
  !*** ./client/src/components/Search/utilities/genericDateTagHandler.js ***!
  \*************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _moment = _interopRequireDefault(__webpack_require__(/*! moment */ "./node_modules/moment/moment.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const genericDateTagHandler = format => (tag, {
  lang
}) => {
  if (!tag.value) {
    return false;
  }
  if (tag.value && lang) {
    _moment.default.locale(lang);
    const dateObject = (0, _moment.default)(tag.value);
    if (dateObject.isValid()) {
      return Object.assign({}, tag, {
        value: dateObject.format(format)
      });
    }
  }
  return tag;
};
var _default = exports["default"] = genericDateTagHandler;

/***/ }),

/***/ "./client/src/components/Search/utilities/mapFormSchemaToTags.js":
/*!***********************************************************************!*\
  !*** ./client/src/components/Search/utilities/mapFormSchemaToTags.js ***!
  \***********************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _defaultTagHandlers = _interopRequireDefault(__webpack_require__(/*! ./defaultTagHandlers */ "./client/src/components/Search/utilities/defaultTagHandlers.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const tagListReducer = (accumulator, {
  key,
  value,
  label
}) => `${accumulator}${label.toLowerCase() || key} ${value || ''} `;
const mapFormSchemaToTags = (formSchema, formData, tagHandlerOverrides = {}) => {
  if (formSchema.metadata.loading) {
    return {};
  }
  let tagHandlers;
  const fieldToTag = field => {
    const tag = {
      key: field.name,
      label: field.title,
      value: formData[field.name]
    };
    let handler;
    if (typeof tagHandlers[`#${tag.key}`] === 'function') {
      handler = tagHandlers[`#${tag.key}`];
    } else if (typeof tagHandlers[field.schemaType] === 'function') {
      handler = tagHandlers[field.schemaType];
    } else {
      handler = tagHandlers.default;
    }
    return handler(tag, field, formSchema, formData);
  };
  const structuralTagHandler = (tag, field) => {
    const {
      children
    } = field;
    if (!Array.isArray(children) || children.length === 0) {
      return false;
    }
    const value = children.map(fieldToTag).filter(subTag => subTag !== false).reduce(tagListReducer, '').trim();
    const linkedFields = children.map(linkedField => linkedField.name);
    const focusSelector = `[name=${children[0].name}]`;
    return value ? Object.assign({}, tag, {
      value,
      linkedFields,
      focusSelector
    }) : false;
  };
  tagHandlers = Object.assign({}, _defaultTagHandlers.default, {
    Structural: structuralTagHandler
  }, tagHandlerOverrides);
  const fields = formSchema.schema.fields;
  const tags = fields.map(fieldToTag).filter(tag => tag !== false);
  const keyedTags = {};
  tags.forEach(tag => {
    keyedTags[tag.key] = tag;
  });
  return keyedTags;
};
var _default = exports["default"] = mapFormSchemaToTags;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/SearchableDropdownField/SearchableDropdownField.js":
/*!************************************************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/SearchableDropdownField/SearchableDropdownField.js ***!
  \************************************************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
var _async = _interopRequireDefault(__webpack_require__(/*! react-select/async */ "./node_modules/react-select/async/dist/react-select-async.esm.js"));
var _Backend = _interopRequireDefault(__webpack_require__(/*! lib/Backend */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/Backend.js"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _Config = _interopRequireDefault(__webpack_require__(/*! lib/Config */ "./client/src/lib/Config.js"));
var _debouncePromise = _interopRequireDefault(__webpack_require__(/*! debounce-promise */ "./node_modules/debounce-promise/dist/index.js"));
var _EmotionCssCacheProvider = _interopRequireDefault(__webpack_require__(/*! containers/EmotionCssCacheProvider/EmotionCssCacheProvider */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/containers/EmotionCssCacheProvider/EmotionCssCacheProvider.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _FieldHolder = _interopRequireDefault(__webpack_require__(/*! components/FieldHolder/FieldHolder */ "./client/src/components/FieldHolder/FieldHolder.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reactSelect = _interopRequireDefault(__webpack_require__(/*! react-select */ "./node_modules/react-select/dist/react-select.esm.js"));
var _url = _interopRequireDefault(__webpack_require__(/*! url */ "./node_modules/url/url.js"));
var _FormConstants = _interopRequireDefault(__webpack_require__(/*! ../Form/FormConstants */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Form/FormConstants.js"));
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const SearchableDropdownField = ({
  clearable = true,
  disabled = false,
  lazyLoad = false,
  multi = false,
  passRef = true,
  placeholder = '',
  options,
  optionUrl,
  onChange = () => {},
  searchable = true,
  value = '',
  SelectComponent = _reactSelect.default,
  AsyncSelectComponent = _async.default,
  ...passThroughProps
}) => {
  const [hasChanges, setHasChanges] = (0, _react.useState)(false);
  const [justChanged, setJustChanged] = (0, _react.useState)(false);
  const [fetchCache, setFetchCache] = (0, _react.useState)({});
  const selectComponentRef = (0, _react.createRef)();
  (0, _react.useEffect)(() => {
    if (!justChanged) {
      return;
    }
    const element = selectComponentRef.current.inputRef;
    const event = new Event('change', {
      bubbles: true
    });
    element.dispatchEvent(event);
    setJustChanged(false);
  });
  const fetchLazyLoadOptions = term => {
    if (fetchCache.hasOwnProperty(term)) {
      return Promise.resolve(fetchCache[term]);
    }
    const fetchUrl = _url.default.parse(optionUrl, true);
    if (fetchUrl.search) {
      delete fetchUrl.search;
    }
    fetchUrl.query.term = term;
    const endpoint = _url.default.format(fetchUrl);
    const csrfHeader = _FormConstants.default.CSRF_HEADER;
    const headers = {};
    headers[csrfHeader] = _Config.default.get('SecurityID');
    return _Backend.default.get(endpoint, headers).then(response => response.json()).then(responseJson => {
      fetchCache[term] = responseJson;
      setFetchCache(fetchCache);
      return responseJson;
    });
  };
  const getLazyLoadOptions = (0, _debouncePromise.default)(input => {
    if (!input) {
      return Promise.resolve([]);
    }
    return fetchLazyLoadOptions(input);
  }, 500);
  const handleChange = val => {
    setHasChanges(false);
    if (JSON.stringify(value) !== JSON.stringify(val)) {
      setHasChanges(true);
      setJustChanged(true);
    }
    onChange(val);
  };
  const handleOnBlur = () => {};
  const className = (0, _classnames.default)({
    'no-change-track': !hasChanges,
    'ss-searchable-dropdown-field--lazy-load': lazyLoad
  });
  const optionsProps = lazyLoad ? {
    loadOptions: getLazyLoadOptions
  } : {
    options
  };
  const noOptionsMessage = inputValue => {
    if (inputValue) {
      return _i18n.default._t('Admin.NO_MATCHING_OPTIONS', 'No matching options');
    }
    return _i18n.default._t('Admin.TYPE_TO_SEARCH', 'Type to search');
  };
  const refProps = passRef ? {
    ref: selectComponentRef
  } : {};
  let val = value;
  if (!multi && val) {
    const keys = Object.keys(val);
    if (keys.length > 0) {
      const key = keys[0];
      const v = val[key];
      if (typeof v === 'object') {
        val = v;
      }
    }
  }
  const inputId = `${passThroughProps.id}__input`;
  const DynamicComponent = lazyLoad ? AsyncSelectComponent : SelectComponent;
  return _react.default.createElement(_EmotionCssCacheProvider.default, null, _react.default.createElement(DynamicComponent, _extends({}, passThroughProps, {
    classNamePrefix: "ss-searchable-dropdown-field",
    className: className,
    isClearable: clearable,
    isDisabled: disabled,
    isMulti: multi,
    isSearchable: searchable,
    placeholder: placeholder,
    onChange: handleChange,
    onBlur: handleOnBlur
  }, optionsProps, {
    noOptionsMessage: noOptionsMessage
  }, refProps, {
    value: val,
    inputId: inputId
  })));
};
exports.Component = SearchableDropdownField;
SearchableDropdownField.propTypes = {
  clearable: _propTypes.default.bool.isRequired,
  disabled: _propTypes.default.bool.isRequired,
  lazyLoad: _propTypes.default.bool.isRequired,
  multi: _propTypes.default.bool.isRequired,
  name: _propTypes.default.string.isRequired,
  placeholder: _propTypes.default.string.isRequired,
  onChange: _propTypes.default.func,
  options: _propTypes.default.arrayOf(_propTypes.default.object),
  optionUrl: _propTypes.default.string,
  passRef: _propTypes.default.bool.isRequired,
  searchable: _propTypes.default.bool.isRequired,
  value: _propTypes.default.any,
  SelectComponent: _propTypes.default.oneOfType([_propTypes.default.object, _propTypes.default.func]).isRequired,
  AsyncSelectComponent: _propTypes.default.oneOfType([_propTypes.default.object, _propTypes.default.func]).isRequired
};
var _default = exports["default"] = (0, _FieldHolder.default)(SearchableDropdownField);

/***/ }),

/***/ "./client/src/components/SingleSelectField/SingleSelectField.js":
/*!**********************************************************************!*\
  !*** ./client/src/components/SingleSelectField/SingleSelectField.js ***!
  \**********************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _FieldHolder = _interopRequireDefault(__webpack_require__(/*! components/FieldHolder/FieldHolder */ "./client/src/components/FieldHolder/FieldHolder.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const SingleSelectField = _props => {
  const defaultProps = {
    source: [],
    extraClass: '',
    className: '',
    data: {
      emptyString: _i18n.default._t('Boolean.ANY', 'Any')
    }
  };
  const props = {
    ...defaultProps,
    ..._props
  };
  const handleChange = event => {
    if (typeof props.onChange === 'function') {
      props.onChange(event, {
        id: props.id,
        value: event.target.value
      });
    }
  };
  const getInputProps = () => {
    const inputProps = {
      className: `${props.className} ${props.extraClass} no-chosen`,
      id: props.id,
      name: props.name,
      disabled: props.disabled
    };
    if (!props.readOnly) {
      Object.assign(inputProps, {
        onChange: handleChange,
        value: props.value || ''
      });
    }
    return inputProps;
  };
  const getReadonlyField = () => {
    let label = props.source && props.source.find(item => item.value === props.value);
    label = typeof label === 'string' ? label : props.value || '';
    return _react.default.createElement(_reactstrap.Input, _extends({
      plaintext: true
    }, getInputProps(), {
      tag: "p"
    }), label);
  };
  const getSelectField = () => {
    const options = props.source ? props.source.slice() : [];
    if (props.data.hasEmptyDefault && !options.find(item => !item.value)) {
      options.unshift({
        value: '',
        title: props.data.emptyString,
        disabled: false
      });
    }
    return _react.default.createElement(_reactstrap.Input, _extends({
      type: "select"
    }, getInputProps()), options.map((item, index) => {
      const key = `${props.name}-${item.value || `empty${index}`}`;
      const description = item.description || null;
      return _react.default.createElement("option", {
        key: key,
        value: item.value,
        disabled: item.disabled,
        title: description
      }, item.title);
    }));
  };
  let field = null;
  if (props.readOnly) {
    field = getReadonlyField();
  } else {
    field = getSelectField();
  }
  return field;
};
exports.Component = SingleSelectField;
SingleSelectField.propTypes = {
  id: _propTypes.default.string,
  name: _propTypes.default.string.isRequired,
  onChange: _propTypes.default.func,
  value: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.number]),
  readOnly: _propTypes.default.bool,
  disabled: _propTypes.default.bool,
  source: _propTypes.default.arrayOf(_propTypes.default.shape({
    value: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.number]),
    title: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.number]),
    description: _propTypes.default.string,
    disabled: _propTypes.default.bool
  })),
  data: _propTypes.default.oneOfType([_propTypes.default.array, _propTypes.default.shape({
    hasEmptyDefault: _propTypes.default.bool,
    emptyString: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.number])
  })])
};
var _default = exports["default"] = (0, _FieldHolder.default)(SingleSelectField);

/***/ }),

/***/ "./client/src/components/StatusBadge/StatusBadge.js":
/*!**********************************************************!*\
  !*** ./client/src/components/StatusBadge/StatusBadge.js ***!
  \**********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.STATUSES = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const STATUSES = exports.STATUSES = ['archived', 'draft', 'modified'];
const StatusBadge = ({
  status,
  text
}) => _react.default.createElement("span", {
  className: (0, _classnames.default)('status-badge', status && `status-badge--${status}`)
}, text);
StatusBadge.propTypes = {
  status: _propTypes.default.oneOf(STATUSES),
  text: _propTypes.default.node.isRequired
};
var _default = exports["default"] = StatusBadge;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/SudoModePasswordField/SudoModePasswordField.js":
/*!********************************************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/SudoModePasswordField/SudoModePasswordField.js ***!
  \********************************************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.Component = SudoModePasswordField;
exports["default"] = void 0;
var _Button = _interopRequireDefault(__webpack_require__(/*! components/Button/Button */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Button/Button.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _Config = _interopRequireDefault(__webpack_require__(/*! lib/Config */ "./client/src/lib/Config.js"));
var _Backend = _interopRequireDefault(__webpack_require__(/*! lib/Backend */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/Backend.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
function SudoModePasswordField(props) {
  const {
    onSuccess,
    autocomplete,
    initiallyCollapsed,
    verifyMessage,
    sectionTitle
  } = props;
  const passwordFieldRef = (0, _react.createRef)();
  const [responseMessage, setResponseMessage] = (0, _react.useState)('');
  const [showVerify, setShowVerify] = (0, _react.useState)(false);
  const clientConfig = _Config.default.getSection('SilverStripe\\Admin\\SudoModeController');
  let verifyMessageValue = verifyMessage;
  if (!verifyMessageValue) {
    if (sectionTitle) {
      verifyMessageValue = _i18n.default.inject(_i18n.default._t('Admin.SUDO_MODE_PASSWORD_FIELD_VERIFY_SECTION_TITLE', '\"{sectionTitle}\" is protected and is in read-only mode. Before editing please verify that it\'s you first.'), {
        sectionTitle
      });
    } else {
      verifyMessageValue = _i18n.default._t('Admin.SUDO_MODE_PASSWORD_FIELD_VERIFY', 'This section is protected and is in read-only mode. Before editing please verify that it\'s you first.');
    }
  }
  const helpLink = clientConfig.helpLink;
  if (helpLink) {
    verifyMessageValue = _react.default.createElement(_react.default.Fragment, null, verifyMessageValue, _react.default.createElement("a", {
      href: helpLink,
      className: "sudo-mode-password-field__notice-help",
      target: "_blank",
      rel: "noopener noreferrer"
    }, _i18n.default._t('Admin.WHATS_THIS', 'What is this?')));
  }
  function handleConfirmClick() {
    setShowVerify(true);
  }
  async function handleVerifyClick() {
    const url = clientConfig.endpoints.activate;
    if (url === null) {
      setResponseMessage('Invalid password message');
      return;
    }
    const fetcher = _Backend.default.createEndpointFetcher({
      url: clientConfig.endpoints.activate,
      method: 'post',
      payloadFormat: 'urlencoded',
      responseFormat: 'json'
    });
    const data = {
      Password: passwordFieldRef.current.value
    };
    const headers = {
      'X-SecurityID': _Config.default.get('SecurityID')
    };
    fetcher(data, headers).then(() => onSuccess()).catch(async err => {
      const responseJson = await err.response.json();
      setResponseMessage(responseJson.message);
    });
  }
  function handleVerifyKeyDown(evt) {
    if (evt.key === 'Enter') {
      evt.stopPropagation();
      evt.preventDefault();
      handleVerifyClick();
    }
  }
  function renderConfirm() {
    return _react.default.createElement("div", {
      className: "sudo-mode__notice sudo-mode-password-field__notice--required"
    }, _react.default.createElement("p", {
      className: "sudo-mode-password-field__notice-message"
    }, verifyMessageValue), !showVerify && _react.default.createElement(_Button.default, {
      className: "sudo-mode-password-field__notice-button",
      color: "info",
      onClick: () => handleConfirmClick(),
      icon: "lock"
    }, _i18n.default._t('Admin.VERIFY_TO_CONTINUE', 'Verify to continue')));
  }
  function renderVerify() {
    const inputProps = {
      type: 'password',
      name: 'SudoModePassword',
      id: 'SudoModePassword',
      className: 'no-change-track',
      autoComplete: autocomplete,
      onKeyDown: evt => handleVerifyKeyDown(evt),
      innerRef: passwordFieldRef,
      autoFocus: true
    };
    const validationProps = responseMessage ? {
      valid: false,
      invalid: true
    } : {};
    return _react.default.createElement("div", {
      className: "sudo-mode-password-field__verify"
    }, _react.default.createElement(_reactstrap.FormGroup, {
      className: "sudo-mode-password-field__verify-form-group form-group"
    }, _react.default.createElement(_reactstrap.Label, {
      for: "SudoModePassword"
    }, _i18n.default._t('Admin.ENTER_PASSWORD', 'Enter your password')), _react.default.createElement(_reactstrap.InputGroup, null, _react.default.createElement(_reactstrap.Input, _extends({}, inputProps, validationProps)), _react.default.createElement(_Button.default, {
      className: "sudo-mode-password-field__verify-button",
      color: "info",
      onClick: () => handleVerifyClick()
    }, _i18n.default._t('Admin.VERIFY', 'Verify')), _react.default.createElement(_reactstrap.FormFeedback, null, responseMessage))));
  }
  const expanded = !initiallyCollapsed || showVerify;
  return _react.default.createElement("div", {
    className: "sudo-mode-password-field"
  }, !expanded && _react.default.createElement("div", {
    className: "sudo-mode-password-field__expander alert alert-info panel"
  }, _react.default.createElement("div", {
    className: "sudo-mode-password-field__expander-text-container"
  }, verifyMessageValue), _react.default.createElement("div", {
    className: "sudo-mode-password-field__expander-button-container"
  }, _react.default.createElement(_Button.default, {
    className: "sudo-mode-password-field__expander-button",
    color: "info",
    onClick: () => handleConfirmClick(),
    icon: "lock"
  }, _i18n.default._t('Admin.VERIFY', 'Verify')))), expanded && _react.default.createElement("div", {
    className: "sudo-mode-password-field__inner alert alert-info panel panel--padded"
  }, renderConfirm(), showVerify && renderVerify()));
}
SudoModePasswordField.propTypes = {
  verifyMessage: _propTypes.default.string,
  onSuccess: _propTypes.default.func.isRequired,
  autocomplete: _propTypes.default.string.isRequired,
  initiallyCollapsed: _propTypes.default.bool.isRequired,
  sectionTitle: _propTypes.default.string.isRequired
};
var _default = exports["default"] = SudoModePasswordField;

/***/ }),

/***/ "./client/src/components/Tabs/Tab.js":
/*!*******************************************!*\
  !*** ./client/src/components/Tabs/Tab.js ***!
  \*******************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function Tab({
  title,
  disabled = false,
  active = false,
  tabClassName,
  onToggle,
  tabIndex = 0,
  index = 0,
  onKeyDown = () => {},
  setTabRef = () => {}
}) {
  if (!title) {
    return null;
  }
  const classNames = (0, _classnames.default)(tabClassName, {
    active
  });
  return _react.default.createElement(_reactstrap.NavItem, null, _react.default.createElement(_reactstrap.NavLink, {
    onClick: onToggle,
    disabled: disabled,
    className: classNames,
    tabIndex: tabIndex,
    onFocus: onToggle,
    onKeyDown: onKeyDown,
    innerRef: el => setTabRef(el, index)
  }, title));
}
Tab.propTypes = {
  title: _propTypes.default.string,
  disabled: _propTypes.default.bool,
  active: _propTypes.default.bool,
  tabClassName: _propTypes.default.string,
  onToggle: _propTypes.default.func.isRequired,
  tabIndex: _propTypes.default.number,
  index: _propTypes.default.number,
  onKeyDown: _propTypes.default.func,
  setTabRef: _propTypes.default.func
};
var _default = exports["default"] = Tab;

/***/ }),

/***/ "./client/src/components/Tabs/TabItem.js":
/*!***********************************************!*\
  !*** ./client/src/components/Tabs/TabItem.js ***!
  \***********************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _useTabContext = _interopRequireWildcard(__webpack_require__(/*! hooks/useTabContext */ "./client/src/hooks/useTabContext.js"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function TabItem({
  name,
  className,
  extraClass,
  disabled,
  children
}) {
  const {
    activeTab,
    isOnActiveTab
  } = (0, _useTabContext.default)();
  const currentTab = name;
  const nextTabContext = (0, _react.useMemo)(() => ({
    activeTab,
    currentTab,
    isOnActiveTab: isOnActiveTab !== false && activeTab === name
  }), [activeTab, currentTab, isOnActiveTab]);
  return _react.default.createElement(_useTabContext.TabContext.Provider, {
    value: nextTabContext
  }, _react.default.createElement(_reactstrap.TabPane, {
    tabId: name,
    className: (0, _classnames.default)(className, extraClass),
    disabled: disabled
  }, _react.default.createElement(_reactstrap.Fade, {
    in: isOnActiveTab
  }, children)));
}
TabItem.propTypes = {
  name: _propTypes.default.string.isRequired,
  extraClass: _propTypes.default.string,
  className: _propTypes.default.string,
  disabled: _propTypes.default.bool
};
var _default = exports["default"] = TabItem;

/***/ }),

/***/ "./client/src/components/Tabs/TabNav.js":
/*!**********************************************!*\
  !*** ./client/src/components/Tabs/TabNav.js ***!
  \**********************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _Tab = _interopRequireDefault(__webpack_require__(/*! ./Tab */ "./client/src/components/Tabs/Tab.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
function TabNav({
  currentTab,
  children,
  onToggle
}) {
  const tabRefs = (0, _react.useRef)([]);
  const setTabRef = (0, _react.useCallback)((el, index) => {
    tabRefs.current[index] = el;
  }, []);
  const handleKeyDown = e => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      return;
    }
    e.preventDefault();
    const tabCount = _react.default.Children.count(children);
    if (e.key === 'Home') {
      tabRefs.current[0]?.focus();
    } else if (e.key === 'End') {
      tabRefs.current[tabCount - 1]?.focus();
    } else {
      const currentIndex = tabRefs.current.findIndex(el => el === document.activeElement);
      const direction = ['ArrowRight'].includes(e.key) ? 1 : -1;
      const nextIndex = currentIndex + direction;
      let wrappedIndex = nextIndex;
      if (nextIndex < 0) {
        wrappedIndex = tabCount - 1;
      } else if (nextIndex >= tabCount) {
        wrappedIndex = 0;
      }
      tabRefs.current[wrappedIndex]?.focus();
    }
  };
  const tabs = _react.default.Children.map(children, (child, index) => {
    const {
      props
    } = child;
    const isActive = currentTab === props.name;
    return _react.default.createElement(_Tab.default, _extends({}, props, {
      onToggle: () => !isActive && onToggle(props.name),
      active: isActive,
      tabIndex: isActive ? 0 : -1,
      onKeyDown: handleKeyDown,
      setTabRef: setTabRef,
      index: index
    }));
  });
  return tabs && tabs.length > 1 ? _react.default.createElement(_reactstrap.Nav, {
    tabs: true,
    role: "tablist"
  }, tabs) : null;
}
TabNav.propTypes = {
  currentTab: _propTypes.default.string,
  onToggle: _propTypes.default.func.isRequired
};
var _default = exports["default"] = TabNav;

/***/ }),

/***/ "./client/src/components/Tabs/Tabs.js":
/*!********************************************!*\
  !*** ./client/src/components/Tabs/Tabs.js ***!
  \********************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.Component = Tabs;
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactRedux = __webpack_require__(/*! react-redux */ "./node_modules/react-redux/dist/cjs/index.js");
var Actions = _interopRequireWildcard(__webpack_require__(/*! state/tabs/TabsActions */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/tabs/TabsActions.js"));
var _useTabContext = _interopRequireWildcard(__webpack_require__(/*! hooks/useTabContext */ "./client/src/hooks/useTabContext.js"));
var _TabNav = _interopRequireDefault(__webpack_require__(/*! ./TabNav */ "./client/src/components/Tabs/TabNav.js"));
var _getDefaultActiveKey = _interopRequireDefault(__webpack_require__(/*! ./getDefaultActiveKey */ "./client/src/components/Tabs/getDefaultActiveKey.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function Tabs({
  hideNav = false,
  children,
  activeTab,
  className = '',
  extraClass = '',
  id,
  activateTab,
  defaultActiveKey
}) {
  const containerProps = {
    className: (0, _classnames.default)([className, extraClass]),
    id
  };
  const currentTab = activeTab || (0, _getDefaultActiveKey.default)(defaultActiveKey, children);
  const tabContext = (0, _useTabContext.default)();
  const isOnActiveTab = tabContext ? tabContext.isOnActiveTab : undefined;
  const nextTabContext = (0, _react.useMemo)(() => ({
    activeTab: currentTab,
    isOnActiveTab
  }), [activeTab, isOnActiveTab]);
  return _react.default.createElement("div", containerProps, _react.default.createElement("div", {
    className: "wrapper"
  }, !hideNav && _react.default.createElement(_TabNav.default, {
    currentTab: currentTab,
    onToggle: activateTab
  }, children), _react.default.createElement(_reactstrap.TabContent, {
    activeTab: currentTab
  }, _react.default.createElement(_useTabContext.TabContext.Provider, {
    value: nextTabContext
  }, children))));
}
Tabs.propTypes = {
  id: _propTypes.default.string.isRequired,
  defaultActiveKey: _propTypes.default.string,
  extraClass: _propTypes.default.string,
  hideNav: _propTypes.default.bool,
  activateTab: _propTypes.default.func,
  activeTab: _propTypes.default.string
};
const createFieldID = props => `${props.formid}__${props.id}`;
function mapStateToProps(state, ownProps) {
  const fieldID = createFieldID(ownProps);
  const field = state.tabs.fields[fieldID] ? state.tabs.fields[fieldID] : {
    activeTab: null
  };
  return {
    ...field
  };
}
function mapDispatchToProps(dispatch, ownProps) {
  const fieldID = createFieldID(ownProps);
  return {
    activateTab(activeTab) {
      dispatch(Actions.activateTab(fieldID, activeTab));
    }
  };
}
var _default = exports["default"] = (0, _reactRedux.connect)(mapStateToProps, mapDispatchToProps)(Tabs);

/***/ }),

/***/ "./client/src/components/Tabs/getDefaultActiveKey.js":
/*!***********************************************************!*\
  !*** ./client/src/components/Tabs/getDefaultActiveKey.js ***!
  \***********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = getDefaultActiveKey;
var _react = __webpack_require__(/*! react */ "./node_modules/react/index.js");
function getDefaultActiveKey(defaultActiveKey, children) {
  const tabs = _react.Children.toArray(children);
  if (!tabs || tabs.length === 0) {
    return '';
  }
  let activeTab;
  if (typeof defaultActiveKey === 'string') {
    activeTab = tabs.find(({
      props: {
        name
      }
    }) => name === defaultActiveKey);
  }
  if (!activeTab) {
    activeTab = tabs[0];
  }
  return activeTab.props.name;
}

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Tag/CompactTagList.js":
/*!*******************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Tag/CompactTagList.js ***!
  \*******************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _TagList = _interopRequireDefault(__webpack_require__(/*! components/Tag/TagList */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Tag/TagList.js"));
var _ResizeAware = _interopRequireDefault(__webpack_require__(/*! components/ResizeAware/ResizeAware */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/ResizeAware/ResizeAware.js"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _SummaryTag = _interopRequireDefault(__webpack_require__(/*! ./SummaryTag */ "./client/src/components/Tag/SummaryTag.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const CompactTagList = ({
  maxSize = 0,
  onSummary = () => {},
  ...listProps
}) => {
  const [showSummaryView, setShowSummaryView] = (0, _react.useState)(false);
  const nodeRef = (0, _react.useRef)(null);
  const getPlaceholderSize = () => {
    const node = nodeRef.current;
    if (!node) {
      return 0;
    }
    const placeholder = node.querySelector('.compact-tag-list__placeholder');
    if (placeholder) {
      return placeholder.getBoundingClientRect().width;
    }
    return 0;
  };
  const refreshShowSummaryView = placeholderWidth => {
    const newShowSummaryView = maxSize < placeholderWidth;
    if (showSummaryView !== newShowSummaryView) {
      setShowSummaryView(newShowSummaryView);
    }
  };
  const onResize = tagListDimension => {
    refreshShowSummaryView(tagListDimension.width);
  };
  (0, _react.useEffect)(() => {
    const placeholderWidth = getPlaceholderSize();
    refreshShowSummaryView(placeholderWidth);
  });
  const count = listProps.tags.length;
  const classes = (0, _classnames.default)('compact-tag-list', {
    'compact-tag-list__show-summary-view': showSummaryView
  });
  return _react.default.createElement("div", {
    className: classes,
    ref: nodeRef
  }, _react.default.createElement(_ResizeAware.default, {
    onResize: onResize,
    className: "compact-tag-list__placeholder",
    "aria-hidden": true
  }, _react.default.createElement(_TagList.default, _extends({}, listProps, {
    focusable: false
  }))), _react.default.createElement("div", {
    className: "compact-tag-list__visible"
  }, showSummaryView ? _react.default.createElement(_SummaryTag.default, {
    count: count,
    onClick: onSummary,
    onNext: listProps.onHolderFocus
  }) : _react.default.createElement(_TagList.default, listProps)));
};
CompactTagList.propTypes = Object.assign({}, _TagList.default.propTypes, {
  maxSize: _propTypes.default.number,
  onSummary: _propTypes.default.func
});
var _default = exports["default"] = CompactTagList;

/***/ }),

/***/ "./client/src/components/Tag/SummaryTag.js":
/*!*************************************************!*\
  !*** ./client/src/components/Tag/SummaryTag.js ***!
  \*************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _Tag = _interopRequireDefault(__webpack_require__(/*! components/Tag/Tag */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Tag/Tag.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const SummaryTag = ({
  label = _i18n.default._t('Admin.SUMMARY_TAG_LABEL', 'filters'),
  count,
  ...props
}) => _react.default.createElement(_Tag.default, _extends({}, props, {
  deletable: false,
  title: `${count} ${label}`
}), count, " ", _react.default.createElement("span", {
  className: "font-icon-sliders",
  "aria-label": label
}));
SummaryTag.propTypes = Object.assign({}, _Tag.default.propTypes, {
  label: _propTypes.default.string,
  count: _propTypes.default.number
});
var _default = exports["default"] = SummaryTag;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Tag/Tag.js":
/*!********************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Tag/Tag.js ***!
  \********************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _Button = _interopRequireDefault(__webpack_require__(/*! components/Button/Button */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Button/Button.js"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const onKeyDown = (e, key, onDeleteKey, onBackSpace, onPrevious, onNext) => {
  switch (e.key) {
    case 'Backspace':
      e.preventDefault();
      onBackSpace(key);
      break;
    case 'Delete':
      e.preventDefault();
      onDeleteKey(key);
      break;
    case 'ArrowLeft':
      e.preventDefault();
      onPrevious(key);
      break;
    case 'ArrowRight':
      e.preventDefault();
      onNext(key);
      break;
    default:
      break;
  }
};
const makeLabel = (key, label, value) => (label || key) + (value ? `: ${value}` : '');
const Tag = ({
  onClick = () => {},
  onDelete = () => {},
  onDeleteKey = () => {},
  onBackSpace = () => {},
  onPrevious = () => {},
  onNext = () => {},
  deletable = false,
  dataKey,
  label,
  value,
  children,
  focusable = true,
  tag = 'span',
  ...props
}) => {
  const title = makeLabel(dataKey, label, value);
  return _react.default.createElement(_Button.default, _extends({}, props, {
    tag: tag,
    role: "button",
    className: (0, _classnames.default)('tag-component', 'btn-sm', {
      'tag-component--deletable': deletable
    }),
    onClick: e => {
      e.preventDefault();
      onClick(dataKey);
    },
    tabIndex: focusable ? 0 : undefined,
    onKeyDown: e => {
      onKeyDown(e, dataKey, onDeleteKey, onBackSpace, onPrevious, onNext);
    },
    title: title
  }), deletable && _react.default.createElement(DeleteButton, {
    onDelete: onDelete,
    dataKey: dataKey
  }), children || title);
};
const focusOnParent = e => {
  e.target.parentElement.focus();
};
const DeleteButton = ({
  dataKey,
  onDelete
}) => _react.default.createElement(_Button.default, {
  onClick: e => {
    e.stopPropagation();
    e.preventDefault();
    onDelete(dataKey);
  },
  "aria-label": _i18n.default._t('Admin.REMOVE_TAG', 'Remove Tag'),
  title: _i18n.default._t('Admin.REMOVE_TAG', 'Remove Tag'),
  onFocus: focusOnParent,
  tabIndex: -1,
  className: "tag-component__delete btn--no-text btn--icon-sm",
  icon: "cancel"
});
Tag.propTypes = {
  onClick: _propTypes.default.func,
  onDelete: _propTypes.default.func,
  onDeleteKey: _propTypes.default.func,
  onBackSpace: _propTypes.default.func,
  onPrevious: _propTypes.default.func,
  onNext: _propTypes.default.func,
  deletable: _propTypes.default.bool,
  dataKey: _propTypes.default.string,
  label: _propTypes.default.string,
  value: _propTypes.default.string,
  focusable: _propTypes.default.bool
};
var _default = exports["default"] = Tag;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Tag/TagList.js":
/*!************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Tag/TagList.js ***!
  \************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _Tag = _interopRequireDefault(__webpack_require__(/*! components/Tag/Tag */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Tag/Tag.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _TagPropType = _interopRequireDefault(__webpack_require__(/*! ./TagPropType */ "./client/src/components/Tag/TagPropType.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const FORWARD = true;
const BACKWARD = false;
const moveFocus = direction => {
  const sibling = document.activeElement[direction ? 'nextElementSibling' : 'previousElementSibling'];
  if (sibling) {
    sibling.focus();
    return true;
  }
  return false;
};
const TagList = ({
  tags,
  deletable = false,
  focusable = true,
  onTagDelete = () => {},
  onTagClick = () => {},
  onHolderFocus = () => {}
}) => {
  const onDeleteKey = key => {
    moveFocus(FORWARD) || onHolderFocus();
    onTagDelete(key);
  };
  const onBackSpace = key => {
    moveFocus(BACKWARD) || moveFocus(FORWARD) || onHolderFocus();
    onTagDelete(key);
  };
  return _react.default.createElement("ul", {
    className: "tag-list"
  }, tags.map(props => _react.default.createElement(_Tag.default, _extends({}, props, {
    tag: "li",
    deletable: deletable,
    dataKey: props.key,
    focusable: focusable,
    onDelete: onTagDelete,
    onDeleteKey: deletable && onTagDelete ? onDeleteKey : undefined,
    onBackSpace: deletable && onTagDelete ? onBackSpace : undefined,
    onNext: () => {
      moveFocus(FORWARD) || onHolderFocus();
    },
    onPrevious: () => {
      moveFocus(BACKWARD);
    },
    onClick: onTagClick
  }))));
};
exports.Component = TagList;
TagList.propTypes = {
  onTagClick: _propTypes.default.func,
  onTagDelete: _propTypes.default.func,
  onHolderFocus: _propTypes.default.func,
  deletable: _propTypes.default.bool,
  tags: _propTypes.default.arrayOf(_TagPropType.default),
  focusable: _propTypes.default.bool
};
var _default = exports["default"] = TagList;

/***/ }),

/***/ "./client/src/components/Tag/TagPropType.js":
/*!**************************************************!*\
  !*** ./client/src/components/Tag/TagPropType.js ***!
  \**************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const TagPropType = _propTypes.default.shape({
  key: _propTypes.default.string.isRequired,
  label: _propTypes.default.string,
  value: _propTypes.default.string
});
var _default = exports["default"] = TagPropType;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/TextField/TextField.js":
/*!********************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/TextField/TextField.js ***!
  \********************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.isMultiline = exports.getInputProps = exports["default"] = exports.Component = void 0;
var _FieldHolder = _interopRequireDefault(__webpack_require__(/*! components/FieldHolder/FieldHolder */ "./client/src/components/FieldHolder/FieldHolder.js"));
var _InputField = __webpack_require__(/*! ../InputField/InputField */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/InputField/InputField.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const isMultiline = props => props.data && props.data.rows > 1;
exports.isMultiline = isMultiline;
const getInputProps = props => {
  const inputProps = (0, _InputField.getInputProps)(props, _InputField.handleChange);
  if (isMultiline(props)) {
    Object.assign(inputProps, {
      type: 'textarea',
      rows: props.data.rows,
      cols: props.data.columns
    });
  }
  return inputProps;
};
exports.getInputProps = getInputProps;
const TextField = _props => {
  const defaultProps = {
    attributes: {},
    className: '',
    extraClass: '',
    type: 'text',
    value: ''
  };
  const props = {
    ...defaultProps,
    ..._props
  };
  const inputProps = getInputProps(props);
  return (0, _InputField.render)(props, inputProps);
};
exports.Component = TextField;
TextField.propTypes = _InputField.propTypes;
var _default = exports["default"] = (0, _FieldHolder.default)(TextField);

/***/ }),

/***/ "./client/src/components/TimeField/TimeField.js":
/*!******************************************************!*\
  !*** ./client/src/components/TimeField/TimeField.js ***!
  \******************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
var _FieldHolder = _interopRequireDefault(__webpack_require__(/*! components/FieldHolder/FieldHolder */ "./client/src/components/FieldHolder/FieldHolder.js"));
var _moment = _interopRequireDefault(__webpack_require__(/*! moment */ "./node_modules/moment/moment.js"));
var _modernizr = _interopRequireDefault(__webpack_require__(/*! modernizr */ "./client/src/.modernizrrc"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _DateField = __webpack_require__(/*! ../DateField/DateField */ "./client/src/components/DateField/DateField.js");
var _InputField = __webpack_require__(/*! ../InputField/InputField */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/InputField/InputField.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const localFormat = 'LT';
const hasNativeSupport = props => props.modernizr.inputtypes.time;
const asHTML5 = props => (0, _DateField.asHTML5)(props, hasNativeSupport);
const convertToLocalised = (props, isoTime) => {
  let localTime = '';
  if (isoTime) {
    const timeObject = (0, _moment.default)(isoTime, 'HH:mm:ss');
    if (timeObject.isValid()) {
      localTime = timeObject.format(localFormat);
    }
  }
  return localTime;
};
const convertToIso = (props, localTime) => {
  let isoTime = '';
  if (localTime) {
    const timeObject = (0, _moment.default)(localTime, localFormat);
    if (timeObject.isValid()) {
      isoTime = timeObject.format('HH:mm:ss');
    }
  }
  return isoTime;
};
const getLocalisedValue = props => (0, _DateField.getLocalisedValue)(props, convertToLocalised);
const handleChange = (props, event) => {
  (0, _DateField.handleChange)(props, event, asHTML5, convertToIso);
};
const getInputProps = props => {
  const placeholder = _i18n.default.inject(_i18n.default._t('Admin.FormatExample', 'Example: {format}'), {
    format: (0, _moment.default)().endOf('month').format(localFormat)
  });
  const value = asHTML5(props) ? props.value : getLocalisedValue(props);
  const type = asHTML5(props) ? 'time' : 'text';
  const inputProps = (0, _InputField.getInputProps)(props, handleChange);
  return {
    ...inputProps,
    type,
    value,
    placeholder
  };
};
const TimeField = _props => {
  const defaultProps = {
    attributes: {},
    className: '',
    data: {},
    extraClass: '',
    modernizr: _modernizr.default,
    type: 'text',
    value: ''
  };
  const props = {
    ...defaultProps,
    ..._props
  };
  const inputProps = getInputProps(props);
  return (0, _InputField.render)(props, inputProps);
};
exports.Component = TimeField;
TimeField.propTypes = {
  lang: _propTypes.default.string,
  modernizr: _propTypes.default.object,
  data: _propTypes.default.shape({
    html5: _propTypes.default.bool
  })
};
var _default = exports["default"] = (0, _FieldHolder.default)(TimeField);

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Tip/Tip.js":
/*!********************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Tip/Tip.js ***!
  \********************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.tipShape = exports["default"] = exports.TIP_TYPES = exports.TIP_IMPORTANCE_LEVELS = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _Button = _interopRequireDefault(__webpack_require__(/*! ../Button/Button */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Button/Button.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const TIP_TYPES = exports.TIP_TYPES = {
  TITLE: 'title',
  INPUT_GROUP: 'input-group'
};
const TIP_IMPORTANCE_LEVELS = exports.TIP_IMPORTANCE_LEVELS = {
  NORMAL: 'normal',
  HIGH: 'high'
};
const tipImportanceMap = {
  [TIP_IMPORTANCE_LEVELS.NORMAL]: {
    iconColor: 'muted',
    description: _i18n.default._t('Admin.NORMAL_TIP', 'Tip')
  },
  [TIP_IMPORTANCE_LEVELS.HIGH]: {
    iconColor: 'danger',
    description: _i18n.default._t('Admin.IMPORTANT_TIP', 'Important tip')
  }
};
function Tip({
  content,
  fieldTitle,
  icon = 'lamp',
  id,
  importance = TIP_IMPORTANCE_LEVELS.NORMAL,
  type = TIP_TYPES.INPUT_GROUP,
  extraClass
}) {
  const {
    iconColor,
    description
  } = tipImportanceMap[importance];
  const label = _i18n.default.inject(_i18n.default._t('Admin.TIP_LABEL', '{description} for {fieldTitle}'), {
    description,
    fieldTitle
  });
  const classes = ['tip', extraClass];
  if (type === TIP_TYPES.TITLE) {
    classes.push('tip--title');
  } else if (type === TIP_TYPES.INPUT_GROUP) {
    classes.push('tip--input-group', 'btn--last', 'btn-outline-secondary', `text-${iconColor}`);
  }
  const buttonId = `${id}-tip`;
  const buttonProps = {
    id: buttonId,
    onClick: () => {},
    className: (0, _classnames.default)(classes),
    noText: true,
    icon
  };
  return _react.default.createElement(_react.default.Fragment, null, _react.default.createElement(_Button.default, buttonProps, label), _react.default.createElement(_reactstrap.UncontrolledPopover, {
    trigger: "legacy",
    placement: "top-end",
    target: buttonId
  }, _react.default.createElement(_reactstrap.PopoverBody, null, content)));
}
const tipShape = exports.tipShape = {
  content: _propTypes.default.string.isRequired,
  importance: _propTypes.default.oneOf(Object.values(TIP_IMPORTANCE_LEVELS)),
  type: _propTypes.default.oneOf(Object.values(TIP_TYPES)),
  icon: _propTypes.default.string
};
Tip.propTypes = {
  ...tipShape,
  extraClass: _propTypes.default.string,
  fieldTitle: _propTypes.default.string.isRequired,
  id: _propTypes.default.string.isRequired
};
var _default = exports["default"] = Tip;

/***/ }),

/***/ "./client/src/components/Toasts/Toast.js":
/*!***********************************************!*\
  !*** ./client/src/components/Toasts/Toast.js ***!
  \***********************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.toastShape = exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _Button = _interopRequireDefault(__webpack_require__(/*! components/Button/Button */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Button/Button.js"));
var _ToastActions = __webpack_require__(/*! ./ToastActions */ "./client/src/components/Toasts/ToastActions.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const toastShape = exports.toastShape = {
  text: _propTypes.default.string.isRequired,
  dismissed: _propTypes.default.bool.isRequired,
  type: _propTypes.default.string.isRequired,
  actions: _propTypes.default.arrayOf(_propTypes.default.shape(_Button.default.propTypes))
};
const Toast = ({
  type,
  text,
  onDismiss = () => {},
  dismissed,
  actions = []
}) => {
  const toggle = e => {
    e.preventDefault();
    onDismiss();
  };
  const className = (0, _classnames.default)('toast', `toast--${type}`, {
    'toast--dismissing': dismissed
  });
  return _react.default.createElement(_reactstrap.Toast, {
    className: className,
    isOpen: true
  }, _react.default.createElement(_reactstrap.ToastBody, {
    className: "toast__body"
  }, _react.default.createElement(_Button.default, {
    className: "toast__close",
    icon: "cancel",
    noText: true,
    onClick: toggle,
    color: "none"
  }, _i18n.default._t('Admin.DISMISS', 'Dismiss')), _react.default.createElement("div", {
    className: "toast__content",
    role: "alert",
    "aria-live": "assertive",
    "aria-atomic": "true"
  }, text)), actions.length > 0 && _react.default.createElement(_ToastActions.ToastActions, {
    actions: actions,
    onDismiss: onDismiss,
    dismissed: dismissed
  }));
};
Toast.propTypes = {
  ...toastShape,
  onDismiss: _propTypes.default.func
};
var _default = exports["default"] = Toast;

/***/ }),

/***/ "./client/src/components/Toasts/ToastActions.js":
/*!******************************************************!*\
  !*** ./client/src/components/Toasts/ToastActions.js ***!
  \******************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.ToastActions = exports.ToastAction = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _Button = _interopRequireDefault(__webpack_require__(/*! components/Button/Button */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Button/Button.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const ToastAction = ({
  label,
  href,
  onClick,
  dismissed,
  onDismiss
}) => {
  const props = href ? {
    href,
    tag: 'a'
  } : {
    onClick: e => {
      e.preventDefault();
      if (!dismissed) {
        if (onClick) {
          onClick();
        }
        onDismiss();
      }
    }
  };
  return _react.default.createElement(_Button.default, _extends({
    color: "link",
    className: "toast__action"
  }, props), label);
};
exports.ToastAction = ToastAction;
const ToastActions = ({
  actions = [],
  dismissed,
  onDismiss
}) => actions.length === 0 ? null : _react.default.createElement("div", {
  className: "toast__actions"
}, actions.slice(0, 2).map((props, index) => _react.default.createElement(ToastAction, _extends({
  key: index
}, props, {
  onDismiss: onDismiss,
  dismissed: dismissed
}))));
exports.ToastActions = ToastActions;
ToastActions.propTypes = {
  dismissed: _propTypes.default.bool.isRequired,
  actions: _propTypes.default.arrayOf(_propTypes.default.shape({
    label: _propTypes.default.string.isRequired,
    href: _propTypes.default.string,
    onClick: _propTypes.default.func
  })),
  onDismiss: _propTypes.default.func.isRequired
};
var _default = exports["default"] = ToastActions;

/***/ }),

/***/ "./client/src/components/Toasts/Toasts.js":
/*!************************************************!*\
  !*** ./client/src/components/Toasts/Toasts.js ***!
  \************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _Toast = _interopRequireDefault(__webpack_require__(/*! ./Toast */ "./client/src/components/Toasts/Toast.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const debounceTime = 100;
const Toasts = ({
  toasts,
  onDismiss,
  onPause,
  onResume
}) => {
  const [timeoutRef, setTimeoutRef] = (0, _react.useState)(undefined);
  const debounce = fn => () => {
    if (timeoutRef) {
      clearTimeout(timeoutRef);
    }
    setTimeoutRef(setTimeout(fn, debounceTime));
  };
  const pause = debounce(onPause);
  const resume = debounce(onResume);
  const handlers = {
    onMouseEnter: pause,
    onFocus: pause,
    onMouseLeave: resume,
    onBlur: resume
  };
  return _react.default.createElement("div", _extends({
    className: "toasts",
    "aria-live": "polite",
    "aria-atomic": "true"
  }, handlers), _react.default.createElement("div", {
    className: "toasts__wrapper"
  }, toasts.map(({
    id,
    ...toast
  }) => _react.default.createElement(_Toast.default, _extends({
    key: id
  }, toast, {
    onDismiss: () => onDismiss(id)
  })))));
};
Toasts.propTypes = {
  toasts: _propTypes.default.arrayOf(_propTypes.default.shape(_Toast.default.propTypes)).isRequired,
  onDismiss: _propTypes.default.func.isRequired,
  onPause: _propTypes.default.func.isRequired,
  onResume: _propTypes.default.func.isRequired
};
var _default = exports["default"] = Toasts;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/TreeDropdownField/TreeDropdownField.js":
/*!************************************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/TreeDropdownField/TreeDropdownField.js ***!
  \************************************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.SINGLE_EMPTY_VALUE = exports.MULTI_EMPTY_VALUE = exports.ConnectedTreeDropdownField = exports.Component = void 0;
Object.defineProperty(exports, "findTreeByID", ({
  enumerable: true,
  get: function () {
    return _treeUtils.findTreeByID;
  }
}));
Object.defineProperty(exports, "findTreeByPath", ({
  enumerable: true,
  get: function () {
    return _treeUtils.findTreeByPath;
  }
}));
Object.defineProperty(exports, "findTreePath", ({
  enumerable: true,
  get: function () {
    return _treeUtils.findTreePath;
  }
}));
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactRedux = __webpack_require__(/*! react-redux */ "./node_modules/react-redux/dist/cjs/index.js");
var _redux = __webpack_require__(/*! redux */ "./node_modules/redux/dist/cjs/redux.cjs");
var _styled = _interopRequireDefault(__webpack_require__(/*! @emotion/styled */ "./node_modules/@emotion/styled/dist/emotion-styled.browser.development.esm.js"));
var _EmotionCssCacheProvider = _interopRequireDefault(__webpack_require__(/*! containers/EmotionCssCacheProvider/EmotionCssCacheProvider */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/containers/EmotionCssCacheProvider/EmotionCssCacheProvider.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _FieldHolder = _interopRequireDefault(__webpack_require__(/*! components/FieldHolder/FieldHolder */ "./client/src/components/FieldHolder/FieldHolder.js"));
var _isomorphicFetch = _interopRequireDefault(__webpack_require__(/*! isomorphic-fetch */ "./node_modules/isomorphic-fetch/fetch-npm-browserify.js"));
var _reactSelect = _interopRequireWildcard(__webpack_require__(/*! react-select */ "./node_modules/react-select/dist/react-select.esm.js"));
var treeDropdownFieldActions = _interopRequireWildcard(__webpack_require__(/*! state/treeDropdownField/TreeDropdownFieldActions */ "./client/src/state/treeDropdownField/TreeDropdownFieldActions.js"));
var _TreeDropdownFieldNode = _interopRequireDefault(__webpack_require__(/*! components/TreeDropdownField/TreeDropdownFieldNode */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/TreeDropdownField/TreeDropdownFieldNode.js"));
var _url = _interopRequireDefault(__webpack_require__(/*! url */ "./node_modules/url/url.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _castStringToElement = __webpack_require__(/*! lib/castStringToElement */ "./client/src/lib/castStringToElement.js");
var _treeUtils = __webpack_require__(/*! ./treeUtils */ "./client/src/components/TreeDropdownField/treeUtils.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const SEARCH_DELAY = 500;
const MULTI_EMPTY_VALUE = exports.MULTI_EMPTY_VALUE = 'unchanged';
const SINGLE_EMPTY_VALUE = exports.SINGLE_EMPTY_VALUE = 0;
const Highlight = ({
  children
}) => _react.default.createElement("span", {
  className: "treedropdownfield__option-title--highlighted"
}, children);
const TreeDropdownField = _props => {
  const defaultProps = {
    value: '',
    extraClass: '',
    className: '',
    tree: {},
    visible: [],
    loading: [],
    failed: [],
    findTreeByPath: _treeUtils.findTreeByPath,
    findTreePath: _treeUtils.findTreePath,
    fetch: _isomorphicFetch.default
  };
  const props = {
    ...defaultProps,
    ..._props
  };
  const propsRef = (0, _react.useRef)(props);
  propsRef.current = props;
  const [opened, setOpened] = (0, _react.useState)(false);
  const searchTimer = (0, _react.useRef)(null);
  const selectField = (0, _react.useRef)(null);
  const oldPropsRef = (0, _react.useRef)(props);
  const renderersRef = (0, _react.useRef)({});
  const componentsRef = (0, _react.useRef)({
    Input: selectProps => renderersRef.current.renderInput(selectProps),
    MenuList: selectProps => renderersRef.current.renderMenuList(selectProps),
    Option: selectProps => renderersRef.current.renderOption(selectProps)
  });
  (0, _react.useEffect)(() => {
    if (!propsRef.current.readOnly && !propsRef.current.disabled) {
      initialise();
    }
    const id = propsRef.current.id;
    const values = propsRef.current.data.multiple ? propsRef.current.data.valueObjects || [] : [propsRef.current.data.valueObject];
    const selected = values.filter(item => item);
    if (selected.length) {
      propsRef.current.actions.treeDropdownField.addSelectedValues(id, selected);
    }
  }, []);
  (0, _react.useEffect)(() => {
    const oldProps = oldPropsRef.current;
    oldPropsRef.current = props;
    if (props.readOnly || props.disabled) {
      return;
    }
    let reload = false;
    let visible = [];
    if (props.search !== oldProps.search) {
      reload = true;
      visible = props.visible;
    }
    if (oldProps.data.urlTree !== props.data.urlTree) {
      reload = true;
    }
    if (oldProps.data.cacheKey !== props.data.cacheKey) {
      reload = true;
    }
    if (reload) {
      loadTree(visible, props.search, props);
    }
  });
  const getVisibleTree = () => propsRef.current.findTreeByPath(propsRef.current.tree, propsRef.current.visible);
  const getBreadcrumbs = (path = propsRef.current.visible) => {
    const breadcrumbs = [];
    if (!path) {
      return breadcrumbs;
    }
    let node = propsRef.current.tree;
    for (const next of path) {
      if (!node.children) {
        break;
      }
      node = node.children.find(child => child.id === next);
      if (!node) {
        break;
      }
      breadcrumbs.push(node);
    }
    return breadcrumbs;
  };
  const getDropdownOptions = () => {
    const value = propsRef.current.value;
    const node = getVisibleTree();
    let options = node ? [...node.children] : [];
    const selectedOptions = propsRef.current.selectedValues.filter(selected => selected.id === value || Array.isArray(value) && value.find(item => item === selected.id));
    if (!opened && propsRef.current.data.showSelectedPath) {
      options = selectedOptions.map(selected => ({
        ...selected,
        title: selected.titlePath || selected.title
      }));
    } else if (selectedOptions.length) {
      options = [...selectedOptions.filter(selected => !options.find(item => item.id === selected.id)), ...options];
    }
    options.unshift({
      id: propsRef.current.data.multiple ? '' : SINGLE_EMPTY_VALUE,
      title: propsRef.current.data.hasEmptyDefault ? propsRef.current.data.emptyString : null,
      disabled: !options.length || !propsRef.current.data.hasEmptyDefault
    });
    return options;
  };
  const getPath = id => {
    const treePath = propsRef.current.findTreePath(propsRef.current.tree, id, propsRef.current.data.treeBaseId);
    const breadcrumbs = getBreadcrumbs(treePath);
    return breadcrumbs.reduce((prev, path) => `${prev}${path.contextString || ''}${path.title}/`, '');
  };
  const initialise = () => loadTree([], propsRef.current.search).then(treeData => {
    let newPath = [];
    if (!propsRef.current.data.multiple && propsRef.current.value) {
      newPath = propsRef.current.findTreePath(treeData, propsRef.current.value, propsRef.current.data.treeBaseId);
      if (newPath) {
        newPath.pop();
      } else {
        newPath = [];
      }
    }
    propsRef.current.actions.treeDropdownField.setVisible(propsRef.current.id, newPath);
  });
  const callFetch = (path, search = '', fetchProps = propsRef.current) => {
    const fetchURL = _url.default.parse(fetchProps.data.urlTree, true);
    if (fetchProps.data.showSearch && search.length) {
      fetchURL.query.search = search;
      fetchURL.query.flatList = '1';
    }
    if (path.length) {
      fetchURL.query.ID = path[path.length - 1];
    } else if (!fetchProps.data.multiple && fetchProps.value) {
      fetchURL.query.forceValue = fetchProps.value;
    }
    fetchURL.query.format = 'json';
    fetchURL.search = null;
    const fetchURLString = _url.default.format(fetchURL);
    return propsRef.current.fetch(fetchURLString, {
      credentials: 'same-origin'
    }).then(response => response.json());
  };
  const lazyLoad = path => {
    const foundPrev = path.find(pathNode => propsRef.current.loading.indexOf(pathNode) > -1 || propsRef.current.failed.indexOf(pathNode) > -1);
    if (foundPrev) {
      return Promise.resolve({});
    }
    const foundTree = propsRef.current.findTreeByPath(propsRef.current.tree, path);
    if (foundTree && (foundTree.count === 0 || foundTree.children.length)) {
      return Promise.resolve({});
    }
    return loadTree(path);
  };
  const loadTree = (path, search = '', loadProps = propsRef.current) => {
    loadProps.actions.treeDropdownField.beginTreeUpdating(loadProps.id, path);
    return callFetch(path, search, loadProps).then(treeData => {
      loadProps.actions.treeDropdownField.updateTree(loadProps.id, path, treeData);
      return treeData;
    }).catch(error => {
      loadProps.actions.treeDropdownField.updateTreeFailed(loadProps.id, path);
      if (typeof loadProps.onLoadingError === 'function') {
        return loadProps.onLoadingError({
          errors: [{
            value: error.message,
            type: 'error'
          }]
        });
      }
      throw error;
    });
  };
  const hasSearch = () => propsRef.current.data.showSearch && Boolean(propsRef.current.search);
  const filterOption = (option, input = '') => {
    const parent = getVisibleTree();
    if ((option.value === SINGLE_EMPTY_VALUE || option.value === '') && (!propsRef.current.data.hasEmptyDefault || propsRef.current.visible.length || hasSearch())) {
      return false;
    }
    const title = option.label && option.label.toLocaleLowerCase();
    const search = input.toLocaleLowerCase();
    return search ? title && title.includes(search) : !parent || !option.value || parent.children.find(child => child.id === option.value);
  };
  const handleOpen = () => {
    setOpened(true);
    handleSearchReset();
  };
  const handleClose = () => {
    setOpened(false);
  };
  const handleSearchReset = () => {
    clearTimeout(searchTimer.current);
    propsRef.current.actions.treeDropdownField.setSearch(propsRef.current.id, '');
  };
  const handleSearchChange = value => {
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      propsRef.current.actions.treeDropdownField.setSearch(propsRef.current.id, value);
    }, SEARCH_DELAY);
  };
  const handleChange = value => {
    let mappedValue = null;
    handleSearchReset();
    if (propsRef.current.data.multiple) {
      mappedValue = MULTI_EMPTY_VALUE;
      if (value && value.length) {
        const uniqueValues = value && value.filter((item, index) => value.findIndex(next => next.id === item.id) === index);
        mappedValue = uniqueValues.map(item => item.id);
        propsRef.current.actions.treeDropdownField.addSelectedValues(propsRef.current.id, uniqueValues);
      }
    } else {
      const id = value ? value.id : null;
      const tree = getVisibleTree() || propsRef.current.tree;
      let object = tree.children.find(item => item.id === id);
      if (object) {
        if (propsRef.current.data.showSelectedPath) {
          object = {
            ...object,
            titlePath: getPath(id)
          };
        }
        propsRef.current.actions.treeDropdownField.addSelectedValues(propsRef.current.id, [object]);
      }
      mappedValue = id || SINGLE_EMPTY_VALUE;
    }
    if (typeof propsRef.current.onChange === 'function') {
      propsRef.current.onChange(mappedValue);
    }
  };
  const handleNavigate = (event, id) => {
    if (hasSearch()) {
      return;
    }
    event.stopPropagation();
    event.nativeEvent.stopImmediatePropagation();
    event.preventDefault();
    let path = propsRef.current.findTreePath(propsRef.current.tree, id, propsRef.current.data.treeBaseId);
    if (!path) {
      path = propsRef.current.visible.slice(0);
      path.push(id);
    }
    lazyLoad(path);
    propsRef.current.actions.treeDropdownField.setVisible(propsRef.current.id, path);
  };
  const handleKeyDown = event => {
    if (hasSearch()) {
      if (event.key === 'Escape') {
        handleSearchReset(event);
      }
      return;
    }
    const focused = selectField.current.state.focusedOption;
    if (!focused) {
      return;
    }
    switch (event.key) {
      case 'ArrowLeft':
        handleBack(event);
        break;
      case 'ArrowRight':
        if (focused.count) {
          handleNavigate(event, focused.id);
        }
        break;
      default:
        break;
    }
  };
  const handleBack = event => {
    if (hasSearch()) {
      return;
    }
    event.stopPropagation();
    event.preventDefault();
    let path = propsRef.current.visible;
    if (path.length) {
      path = path.slice(0, path.length - 1);
    }
    lazyLoad(path);
    propsRef.current.actions.treeDropdownField.setVisible(propsRef.current.id, path);
  };
  const renderInput = ({
    children,
    ...selectProps
  }) => {
    selectProps.id = propsRef.current.id;
    return _react.default.createElement(_reactSelect.components.Input, selectProps, children);
  };
  const renderBreadcrumbs = (breadcrumbs, {
    cx,
    getStyles,
    getClassNames,
    ...selectProps
  }) => {
    if (breadcrumbs.length === 0) {
      return null;
    }
    breadcrumbs = breadcrumbs.map(item => item.title).join(' / ');
    const icon = hasSearch() ? 'font-icon-search' : 'font-icon-left-open-big';
    const className = cx({
      option: true,
      breadcrumbs: true
    }, getClassNames('option', {}));
    const StyledDiv = _styled.default.div(getStyles('option', selectProps));
    return _react.default.createElement(StyledDiv, {
      className: className,
      onClick: handleBack,
      role: "button",
      tabIndex: 0
    }, _react.default.createElement("button", {
      type: "button",
      className: "treedropdownfield__breadcrumbs-button"
    }, _react.default.createElement("span", {
      className: `icon ${icon}`,
      "aria-hidden": "true"
    })), _react.default.createElement("span", {
      className: "treedropdownfield__breadcrumbs-crumbs flexbox-area-grow"
    }, breadcrumbs));
  };
  const renderMenuList = ({
    children,
    ...selectProps
  }) => {
    const breadcrumbs = getBreadcrumbs();
    return _react.default.createElement(_reactSelect.components.MenuList, selectProps, renderBreadcrumbs(breadcrumbs, selectProps), children);
  };
  const renderOption = ({
    children,
    ...selectProps
  }) => {
    let button = null;
    const tree = selectProps.data;
    if (tree.count && !hasSearch()) {
      const handleNavigateClick = event => handleNavigate(event, tree.id);
      button = _react.default.createElement("button", {
        type: "button",
        className: "treedropdownfield__option-button fill-width",
        onClick: handleNavigateClick,
        onKeyDown: event => handleKeyDown(event),
        onTouchStart: handleNavigateClick
      }, _react.default.createElement("span", {
        className: "treedropdownfield__option-count-icon font-icon-right-open-big",
        "aria-hidden": "true"
      }));
    }
    let subtitle = null;
    if (hasSearch()) {
      subtitle = tree.contextString;
      if (!subtitle && propsRef.current.data.hasEmptyDefault && !propsRef.current.visible.length) {
        subtitle = propsRef.current.data.emptyString;
      }
    }
    return _react.default.createElement(_reactSelect.components.Option, selectProps, _react.default.createElement("span", {
      className: "treedropdownfield__option-title-box flexbox-area-grow fill-height"
    }, _react.default.createElement("span", {
      className: "treedropdownfield__option-title"
    }, children), subtitle && _react.default.createElement("span", {
      className: "treedropdownfield__option-context"
    }, subtitle)), button);
  };
  const renderReadOnly = () => {
    const inputProps = {
      id: props.id,
      readOnly: props.readOnly,
      disabled: props.disabled
    };
    const className = props.extraClass ? `treedropdownfield ${props.extraClass}` : 'treedropdownfield';
    let title = props.data.hasEmptyDefault ? props.data.emptyString : '';
    const selected = props.selectedValues;
    if (props.data.multiple) {
      const values = props.value.map(value => selected.find(item => item.id === value) || value);
      title = values.map(value => value.title).join(', ');
    } else {
      const value = selected.find(item => item.id === props.value);
      title = props.value;
      if (value && typeof value.title === 'string') {
        title = value.title;
      }
    }
    return _react.default.createElement("div", {
      className: className
    }, _react.default.createElement("span", {
      className: "treedropdownfield__title",
      role: "textbox",
      "aria-readonly": "true",
      tabIndex: "0"
    }, title), _react.default.createElement(_reactstrap.Input, _extends({
      type: "hidden",
      name: props.name,
      value: props.value
    }, inputProps)));
  };
  const formatOptionLabel = option => {
    const {
      title
    } = option;
    return propsRef.current.search.length ? (0, _castStringToElement.mapHighlight)(title || '', propsRef.current.search, Highlight) : title;
  };
  const noOptionsMessage = ({
    inputValue
  }) => {
    const visibleTree = getVisibleTree() || {};
    if (propsRef.current.failed.indexOf(visibleTree.id || 0) >= 0) {
      return _i18n.default._t('Admin.TREEDROPDOWN_FAILED', 'Failed to load');
    }
    if (inputValue || !visibleTree.id) {
      return _i18n.default._t('Admin.TREEDROPDOWN_NO_OPTIONS', 'No options');
    }
    return _i18n.default._t('Admin.TREEDROPDOWN_NO_CHILDREN', 'No children');
  };
  renderersRef.current = {
    renderInput,
    renderMenuList,
    renderOption
  };
  if (props.readOnly || props.disabled) {
    return renderReadOnly();
  }
  const className = props.extraClass ? `treedropdownfield ${props.extraClass}` : 'treedropdownfield';
  const options = getDropdownOptions();
  const rawValue = Array.isArray(props.value) ? props.value : [props.value];
  let value = props.selectedValues.filter(item => rawValue.includes(item.id));
  if (!value.length) {
    value = options.filter(item => rawValue.includes(item.id));
  }
  if (!value.length && props.data.hasEmptyDefault) {
    value = options[0];
  }
  const showSearch = typeof props.data.showSearch !== 'undefined' ? props.data.showSearch : false;
  const visibleTree = getVisibleTree() || {};
  const isLoading = props.loading.indexOf(visibleTree.id || 0) >= 0;
  return _react.default.createElement(_EmotionCssCacheProvider.default, null, _react.default.createElement(_reactSelect.default, {
    isSearchable: showSearch,
    isMulti: props.data.multiple,
    isClearable: true,
    className: className,
    name: props.name,
    options: options,
    delimiter: ",",
    components: componentsRef.current,
    formatOptionLabel: formatOptionLabel,
    filterOption: filterOption,
    onChange: handleChange,
    onMenuOpen: handleOpen,
    onMenuClose: handleClose,
    onKeyDown: handleKeyDown,
    onInputChange: handleSearchChange,
    isLoading: isLoading,
    loadingMessage: () => _i18n.default._t('Admin.TREEDROPDOWN_LOADING', 'Loading...'),
    noOptionsMessage: noOptionsMessage,
    value: value,
    ref: selectField,
    placeholder: props.data.emptyString,
    getOptionLabel: ({
      title
    }) => title,
    getOptionValue: ({
      id
    }) => id,
    classNamePrefix: "treedropdownfield",
    classNames: {
      option: () => 'fill-width'
    },
    isOptionDisabled: option => option.disabled
  }));
};
exports.Component = TreeDropdownField;
TreeDropdownField.propTypes = {
  className: _propTypes.default.string,
  extraClass: _propTypes.default.string,
  id: _propTypes.default.string,
  name: _propTypes.default.string.isRequired,
  onChange: _propTypes.default.func,
  value: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.number, _propTypes.default.array]),
  readOnly: _propTypes.default.bool,
  disabled: _propTypes.default.bool,
  tree: _propTypes.default.shape(_TreeDropdownFieldNode.default.propTypes),
  findTreeByPath: _propTypes.default.func,
  findTreePath: _propTypes.default.func,
  visible: _propTypes.default.array,
  loading: _propTypes.default.array,
  failed: _propTypes.default.array,
  selectedValues: _propTypes.default.array,
  data: _propTypes.default.shape({
    cacheKey: _propTypes.default.string,
    urlTree: _propTypes.default.string.isRequired,
    emptyString: _propTypes.default.string,
    valueObject: _propTypes.default.shape(_TreeDropdownFieldNode.default.propTypes),
    valueObjects: _propTypes.default.arrayOf(_propTypes.default.shape(_TreeDropdownFieldNode.default.propTypes)),
    hasEmptyDefault: _propTypes.default.bool,
    showSearch: _propTypes.default.bool,
    multiple: _propTypes.default.bool,
    showSelectedPath: _propTypes.default.bool,
    treeBaseId: _propTypes.default.number
  }),
  onLoadingError: _propTypes.default.func,
  search: _propTypes.default.string,
  actions: _propTypes.default.shape({
    treeDropdownField: _propTypes.default.object
  }),
  fetch: _propTypes.default.func
};
function mapStateToProps(state, ownProps) {
  const id = ownProps.id;
  const field = state.treeDropdownField.fields[id] ? state.treeDropdownField.fields[id] : {
    tree: {},
    visible: [],
    loading: [],
    failed: [],
    search: '',
    selectedValues: []
  };
  let value = ownProps.value;
  if (ownProps.data.multiple && ownProps.value === MULTI_EMPTY_VALUE) {
    value = [];
  }
  if (!ownProps.data.multiple && !ownProps.value) {
    value = SINGLE_EMPTY_VALUE;
  }
  return {
    ...field,
    value
  };
}
function mapDispatchToProps(dispatch) {
  return {
    actions: {
      treeDropdownField: (0, _redux.bindActionCreators)(treeDropdownFieldActions, dispatch)
    }
  };
}
const ConnectedTreeDropdownField = exports.ConnectedTreeDropdownField = (0, _reactRedux.connect)(mapStateToProps, mapDispatchToProps)(TreeDropdownField);
var _default = exports["default"] = (0, _FieldHolder.default)(ConnectedTreeDropdownField);

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/TreeDropdownField/TreeDropdownFieldNode.js":
/*!****************************************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/TreeDropdownField/TreeDropdownFieldNode.js ***!
  \****************************************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const TreeDropdownFieldNode = () => null;
TreeDropdownFieldNode.propTypes = {
  id: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.number]),
  title: _propTypes.default.string,
  titlePath: _propTypes.default.string,
  disabled: _propTypes.default.bool,
  parentid: _propTypes.default.number,
  count: _propTypes.default.number,
  depth: _propTypes.default.number,
  expanded: _propTypes.default.bool,
  limited: _propTypes.default.bool,
  marked: _propTypes.default.bool,
  opened: _propTypes.default.bool,
  children: _propTypes.default.array
};
var _default = exports["default"] = TreeDropdownFieldNode;

/***/ }),

/***/ "./client/src/components/TreeDropdownField/treeUtils.js":
/*!**************************************************************!*\
  !*** ./client/src/components/TreeDropdownField/treeUtils.js ***!
  \**************************************************************/
/***/ (function(__unused_webpack_module, exports) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.findTreePath = exports.findTreeByPath = exports.findTreeByID = void 0;
const findTreeByPath = (tree, path) => {
  if (!tree || Object.keys(tree).length === 0) {
    return null;
  }
  if (path.length === 0) {
    return tree;
  }
  const subPath = path.slice(0);
  const nextID = subPath.shift();
  const subTree = tree.children.find(nextSubTree => nextSubTree.id === nextID);
  if (subTree) {
    return findTreeByPath(subTree, subPath);
  }
  return null;
};
exports.findTreeByPath = findTreeByPath;
const findTreeByID = (tree, id) => {
  if (!id || !tree || !tree.children || Object.keys(tree).length === 0) {
    return null;
  }
  if (tree.id === id) {
    return tree;
  }
  for (const child of tree.children) {
    const found = findTreeByID(child, id);
    if (found !== null) {
      return found;
    }
  }
  return null;
};
exports.findTreeByID = findTreeByID;
const findTreePath = (tree, id, treeBaseId = 0) => {
  if (!id) {
    return [];
  }
  if (!tree || Object.keys(tree).length === 0) {
    return null;
  }
  if (tree.id === id) {
    return [tree.id];
  }
  if (!tree.children) {
    return null;
  }
  for (const child of tree.children) {
    const childPath = findTreePath(child, id);
    if (childPath !== null) {
      if (tree.id && tree.id !== treeBaseId) {
        childPath.unshift(tree.id);
      }
      return childPath;
    }
  }
  return null;
};
exports.findTreePath = findTreePath;

/***/ }),

/***/ "./client/src/components/TreeView/TreeView.js":
/*!****************************************************!*\
  !*** ./client/src/components/TreeView/TreeView.js ***!
  \****************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _TreeViewConstants = __webpack_require__(/*! ./TreeViewConstants */ "./client/src/components/TreeView/TreeViewConstants.js");
var _TreeViewSelectors = __webpack_require__(/*! ./TreeViewSelectors */ "./client/src/components/TreeView/TreeViewSelectors.js");
var _TreeViewActions = __webpack_require__(/*! ./TreeViewActions */ "./client/src/components/TreeView/TreeViewActions.js");
var _TreeViewContext = _interopRequireDefault(__webpack_require__(/*! ./TreeViewContext */ "./client/src/components/TreeView/TreeViewContext.js"));
var _TreeViewItem = __webpack_require__(/*! ./TreeViewItem */ "./client/src/components/TreeView/TreeViewItem.js");
var _TreeViewToggle = _interopRequireDefault(__webpack_require__(/*! ./TreeViewToggle */ "./client/src/components/TreeView/TreeViewToggle.js"));
var _treeViewHooks = __webpack_require__(/*! ./treeViewHooks */ "./client/src/components/TreeView/treeViewHooks.js");
var _treeViewStore = __webpack_require__(/*! ./treeViewStore */ "./client/src/components/TreeView/treeViewStore.js");
var _treeViewUtils = __webpack_require__(/*! ./treeViewUtils */ "./client/src/components/TreeView/treeViewUtils.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const TreeView = ({
  treeId,
  fetchChildren,
  fetchPath = null,
  currentId: givenCurrentId = null,
  reloadKey = null,
  reloadIds = null,
  onOpen = null,
  onShowAsList = null,
  label,
  titleRowText = '',
  isSidePanel = false
}) => {
  const store = (0, _treeViewStore.getTreeStore)(treeId);
  const navRef = (0, _react.useRef)(null);
  const hasTitleRow = Boolean(titleRowText);
  const currentId = (0, _treeViewUtils.parseItemId)(givenCurrentId);
  const isTitleRowExpanded = (0, _treeViewStore.useTreeValue)(store, tree => (0, _TreeViewSelectors.isTitleRowExpandedIn)(tree, titleRowText));
  const isCurrentItemShown = (0, _treeViewStore.useTreeValue)(store, tree => (0, _TreeViewSelectors.isItemShown)(tree, currentId, (0, _TreeViewSelectors.isTitleRowExpandedIn)(tree, titleRowText)));
  (0, _treeViewHooks.useRevealCurrentItem)(store, {
    currentId,
    fetchChildren,
    fetchPath
  });
  (0, _treeViewHooks.useReloadOnKeyChange)(store, {
    reloadKey,
    reloadIds,
    titleRowText,
    fetchChildren,
    fetchPath
  });
  (0, _treeViewHooks.useRestoreScroll)(store, navRef);
  (0, _treeViewHooks.useScrollToCurrentItem)(navRef, currentId, isCurrentItemShown);
  const openItem = (0, _react.useCallback)((item, event) => {
    if (onOpen) {
      event.preventDefault();
      (0, _TreeViewActions.trackOpenRequest)(store, item.id, onOpen(item, event));
    }
  }, [store, onOpen]);
  const showAsList = (0, _react.useCallback)((item, event) => {
    if (onShowAsList) {
      event.preventDefault();
      onShowAsList(item, event);
    }
  }, [onShowAsList]);
  const context = (0, _react.useMemo)(() => ({
    store,
    fetchChildren,
    onOpen: openItem,
    onShowAsList: showAsList
  }), [store, fetchChildren, openItem, showAsList]);
  const handleTitleRowToggle = () => isTitleRowExpanded ? (0, _TreeViewActions.collapseItem)(store, _TreeViewConstants.TOP_LEVEL_ID) : (0, _TreeViewActions.expandItem)(store, _TreeViewConstants.TOP_LEVEL_ID);
  return _react.default.createElement("nav", {
    ref: navRef,
    className: (0, _classnames.default)('tree-view', {
      'tree-view--side-panel': isSidePanel
    }),
    "aria-label": label
  }, hasTitleRow && _react.default.createElement("div", {
    className: (0, _classnames.default)('tree-view__title-row', {
      'tree-view__title-row--expanded': isTitleRowExpanded
    })
  }, _react.default.createElement(_TreeViewToggle.default, {
    title: titleRowText,
    isExpanded: isTitleRowExpanded,
    onClick: handleTitleRowToggle
  }), _react.default.createElement("span", {
    className: "tree-view__title-row-text"
  }, titleRowText)), isTitleRowExpanded && _react.default.createElement("ul", {
    className: "tree-view__list"
  }, _react.default.createElement(_TreeViewContext.default.Provider, {
    value: context
  }, _react.default.createElement(_TreeViewItem.TreeViewItems, {
    parentId: _TreeViewConstants.TOP_LEVEL_ID
  }))));
};
TreeView.propTypes = {
  treeId: _propTypes.default.string.isRequired,
  fetchChildren: _propTypes.default.func.isRequired,
  fetchPath: _propTypes.default.func,
  currentId: _propTypes.default.oneOfType([_propTypes.default.number, _propTypes.default.string]),
  reloadKey: _propTypes.default.oneOfType([_propTypes.default.number, _propTypes.default.string]),
  reloadIds: _propTypes.default.arrayOf(_propTypes.default.oneOfType([_propTypes.default.number, _propTypes.default.string])),
  onOpen: _propTypes.default.func,
  onShowAsList: _propTypes.default.func,
  label: _propTypes.default.string.isRequired,
  titleRowText: _propTypes.default.string,
  isSidePanel: _propTypes.default.bool
};
var _default = exports["default"] = TreeView;

/***/ }),

/***/ "./client/src/components/TreeView/TreeViewActionTypes.js":
/*!***************************************************************!*\
  !*** ./client/src/components/TreeView/TreeViewActionTypes.js ***!
  \***************************************************************/
/***/ (function(__unused_webpack_module, exports) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _default = exports["default"] = {
  FETCH_CHILDREN_REQUEST: 'FETCH_CHILDREN_REQUEST',
  FETCH_CHILDREN_SUCCESS: 'FETCH_CHILDREN_SUCCESS',
  FETCH_CHILDREN_FAILURE: 'FETCH_CHILDREN_FAILURE',
  EXPAND_ITEM: 'EXPAND_ITEM',
  COLLAPSE_ITEM: 'COLLAPSE_ITEM',
  SET_SCROLL: 'SET_SCROLL',
  REVEAL_REQUEST: 'REVEAL_REQUEST',
  REVEAL_SUCCESS: 'REVEAL_SUCCESS',
  REVEAL_FAILURE: 'REVEAL_FAILURE',
  RELOAD_REQUEST: 'RELOAD_REQUEST',
  OPEN_REQUEST: 'OPEN_REQUEST',
  OPEN_FAILURE: 'OPEN_FAILURE'
};

/***/ }),

/***/ "./client/src/components/TreeView/TreeViewActions.js":
/*!***********************************************************!*\
  !*** ./client/src/components/TreeView/TreeViewActions.js ***!
  \***********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.collapseItem = collapseItem;
exports.expandItem = expandItem;
exports.loadChildren = loadChildren;
exports.reloadTree = reloadTree;
exports.revealItem = revealItem;
exports.setScroll = setScroll;
exports.trackOpenRequest = trackOpenRequest;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _TreeViewActionTypes = _interopRequireDefault(__webpack_require__(/*! ./TreeViewActionTypes */ "./client/src/components/TreeView/TreeViewActionTypes.js"));
var _TreeViewConstants = __webpack_require__(/*! ./TreeViewConstants */ "./client/src/components/TreeView/TreeViewConstants.js");
var _TreeViewSelectors = __webpack_require__(/*! ./TreeViewSelectors */ "./client/src/components/TreeView/TreeViewSelectors.js");
var _treeViewUtils = __webpack_require__(/*! ./treeViewUtils */ "./client/src/components/TreeView/treeViewUtils.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function expandItem(store, id) {
  store.dispatch({
    type: _TreeViewActionTypes.default.EXPAND_ITEM,
    id
  });
}
function collapseItem(store, id) {
  store.dispatch({
    type: _TreeViewActionTypes.default.COLLAPSE_ITEM,
    id
  });
}
function setScroll(store, scrollTop) {
  store.dispatch({
    type: _TreeViewActionTypes.default.SET_SCROLL,
    scrollTop
  });
}
const activeRequests = new WeakMap();
async function requestChildren(store, parentId, fetchChildren) {
  store.dispatch({
    type: _TreeViewActionTypes.default.FETCH_CHILDREN_REQUEST,
    parentId
  });
  let children = null;
  try {
    children = await fetchChildren(parentId);
  } catch (error) {}
  const isItemArray = Array.isArray(children) && children.every(item => item !== null && typeof item === 'object' && (0, _treeViewUtils.parseItemId)(item.id) !== null);
  store.dispatch(isItemArray ? {
    type: _TreeViewActionTypes.default.FETCH_CHILDREN_SUCCESS,
    parentId,
    items: children.map(item => ({
      ...item,
      id: (0, _treeViewUtils.parseItemId)(item.id)
    }))
  } : {
    type: _TreeViewActionTypes.default.FETCH_CHILDREN_FAILURE,
    parentId
  });
}
function loadChildren(store, parentId, fetchChildren) {
  const tree = store.getState();
  const parentItem = tree.items[parentId];
  const requests = activeRequests.get(store) || new Map();
  const activeRequest = requests.get(parentId);
  if ((0, _TreeViewSelectors.areChildrenLoading)(tree, parentId)) {
    return activeRequest || Promise.resolve();
  }
  if (activeRequest) {
    return activeRequest.then(() => loadChildren(store, parentId, fetchChildren));
  }
  if (parentItem && parentItem.limited) {
    return Promise.resolve();
  }
  const request = requestChildren(store, parentId, fetchChildren).finally(() => requests.delete(parentId));
  requests.set(parentId, request);
  activeRequests.set(store, requests);
  return request;
}
async function revealItem(store, id, fetchChildren, fetchPath) {
  store.dispatch({
    type: _TreeViewActionTypes.default.REVEAL_REQUEST,
    id
  });
  if (id === null) {
    return;
  }
  const {
    revealCount
  } = store.getState();
  const storedAncestorIds = (0, _TreeViewSelectors.getStoredAncestorIds)(store.getState(), id);
  if (storedAncestorIds) {
    store.dispatch({
      type: _TreeViewActionTypes.default.REVEAL_SUCCESS,
      revealCount,
      ancestorIds: storedAncestorIds
    });
    return;
  }
  if (!fetchPath) {
    return;
  }
  try {
    const path = await fetchPath(id);
    const tree = store.getState();
    if (!tree.isRevealing || tree.revealCount !== revealCount) {
      return;
    }
    const ancestorIds = Array.isArray(path) ? path.map(ancestorId => Number(ancestorId) === _TreeViewConstants.TOP_LEVEL_ID ? _TreeViewConstants.TOP_LEVEL_ID : (0, _treeViewUtils.parseItemId)(ancestorId)) : [null];
    if (ancestorIds.includes(null)) {
      store.dispatch({
        type: _TreeViewActionTypes.default.REVEAL_FAILURE,
        revealCount
      });
      return;
    }
    const unloadedParentIds = (0, _TreeViewSelectors.getUnloadedChainParentIds)(tree, id, ancestorIds);
    store.dispatch({
      type: _TreeViewActionTypes.default.REVEAL_SUCCESS,
      revealCount,
      ancestorIds
    });
    await Promise.all(unloadedParentIds.map(parentId => loadChildren(store, parentId, fetchChildren)));
  } catch (error) {
    store.dispatch({
      type: _TreeViewActionTypes.default.REVEAL_FAILURE,
      revealCount
    });
  }
}
function shouldRevealAfterReload(tree, {
  reloadKey,
  titleRowText,
  currentIdBefore,
  wasCurrentItemShown
}) {
  const isLatestReload = tree.reloadKey === reloadKey;
  const wasItemShown = tree.currentId === currentIdBefore ? wasCurrentItemShown : tree.currentId !== null;
  const areAncestorsStillExpanded = (0, _TreeViewSelectors.areStoredAncestorsExpanded)(tree, tree.currentId, (0, _TreeViewSelectors.isTitleRowExpandedIn)(tree, titleRowText));
  const hasItemMoved = (0, _TreeViewSelectors.isMissingFromLoadedChain)(tree, tree.currentId);
  return isLatestReload && (tree.isRevealFailed || wasItemShown && areAncestorsStillExpanded && hasItemMoved);
}
async function reloadTree(store, reloadKey, {
  reloadIds = null,
  titleRowText,
  fetchChildren,
  fetchPath
}) {
  const treeBefore = store.getState();
  const currentIdBefore = treeBefore.currentId;
  const isTitleRowExpanded = (0, _TreeViewSelectors.isTitleRowExpandedIn)(treeBefore, titleRowText);
  const wasCurrentItemShown = (0, _TreeViewSelectors.isItemShown)(treeBefore, currentIdBefore, isTitleRowExpanded);
  const validReloadIds = (reloadIds || []).map(_treeViewUtils.parseItemId).filter(id => id !== null);
  const isReloadedItemHidden = validReloadIds.some(id => treeBefore.items[id] && !(0, _TreeViewSelectors.isItemShown)(treeBefore, id, isTitleRowExpanded));
  const parentIds = validReloadIds.length && !isReloadedItemHidden ? (0, _TreeViewSelectors.getReloadParentIds)(treeBefore, validReloadIds) : null;
  store.dispatch({
    type: _TreeViewActionTypes.default.RELOAD_REQUEST,
    reloadKey,
    parentIds
  });
  const keptParentIds = Object.keys(store.getState().childIds).map(Number).filter(id => parentIds === null || parentIds.includes(id));
  await Promise.all(keptParentIds.map(id => loadChildren(store, id, fetchChildren)));
  const treeAfter = store.getState();
  if (shouldRevealAfterReload(treeAfter, {
    reloadKey,
    titleRowText,
    currentIdBefore,
    wasCurrentItemShown
  })) {
    await revealItem(store, treeAfter.currentId, fetchChildren, fetchPath);
  }
}
async function trackOpenRequest(store, id, request) {
  if (request === false) {
    return;
  }
  store.dispatch({
    type: _TreeViewActionTypes.default.OPEN_REQUEST,
    id
  });
  const {
    openCount
  } = store.getState();
  if (!request || typeof request.then !== 'function') {
    return;
  }
  let outcome;
  try {
    outcome = await request;
  } catch (error) {
    outcome = false;
  }
  if (outcome === false) {
    store.dispatch({
      type: _TreeViewActionTypes.default.OPEN_FAILURE,
      openCount
    });
  }
}

/***/ }),

/***/ "./client/src/components/TreeView/TreeViewConstants.js":
/*!*************************************************************!*\
  !*** ./client/src/components/TreeView/TreeViewConstants.js ***!
  \*************************************************************/
/***/ (function(__unused_webpack_module, exports) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.TOP_LEVEL_ID = exports.STATUS = void 0;
const STATUS = exports.STATUS = {
  LOADING: 'loading',
  FAILED: 'failed'
};
const TOP_LEVEL_ID = exports.TOP_LEVEL_ID = 0;

/***/ }),

/***/ "./client/src/components/TreeView/TreeViewContext.js":
/*!***********************************************************!*\
  !*** ./client/src/components/TreeView/TreeViewContext.js ***!
  \***********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = __webpack_require__(/*! react */ "./node_modules/react/index.js");
const TreeViewContext = (0, _react.createContext)(null);
var _default = exports["default"] = TreeViewContext;

/***/ }),

/***/ "./client/src/components/TreeView/TreeViewFailedItem.js":
/*!**************************************************************!*\
  !*** ./client/src/components/TreeView/TreeViewFailedItem.js ***!
  \**************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const TreeViewFailedItem = ({
  onRetry
}) => _react.default.createElement("li", {
  className: "tree-view__item tree-view__item--failed"
}, _react.default.createElement("button", {
  type: "button",
  className: "tree-view__link",
  onClick: onRetry
}, _i18n.default._t('Admin.TREEVIEW_FAILED_RETRY', 'Failed to load. Try again')));
TreeViewFailedItem.propTypes = {
  onRetry: _propTypes.default.func.isRequired
};
var _default = exports["default"] = TreeViewFailedItem;

/***/ }),

/***/ "./client/src/components/TreeView/TreeViewItem.js":
/*!********************************************************!*\
  !*** ./client/src/components/TreeView/TreeViewItem.js ***!
  \********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.TreeViewItems = void 0;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _StatusBadge = _interopRequireDefault(__webpack_require__(/*! components/StatusBadge/StatusBadge */ "./client/src/components/StatusBadge/StatusBadge.js"));
var _TreeViewConstants = __webpack_require__(/*! ./TreeViewConstants */ "./client/src/components/TreeView/TreeViewConstants.js");
var _TreeViewSelectors = __webpack_require__(/*! ./TreeViewSelectors */ "./client/src/components/TreeView/TreeViewSelectors.js");
var _TreeViewActions = __webpack_require__(/*! ./TreeViewActions */ "./client/src/components/TreeView/TreeViewActions.js");
var _TreeViewContext = _interopRequireDefault(__webpack_require__(/*! ./TreeViewContext */ "./client/src/components/TreeView/TreeViewContext.js"));
var _TreeViewFailedItem = _interopRequireDefault(__webpack_require__(/*! ./TreeViewFailedItem */ "./client/src/components/TreeView/TreeViewFailedItem.js"));
var _TreeViewLoadingItem = _interopRequireDefault(__webpack_require__(/*! ./TreeViewLoadingItem */ "./client/src/components/TreeView/TreeViewLoadingItem.js"));
var _TreeViewToggle = _interopRequireDefault(__webpack_require__(/*! ./TreeViewToggle */ "./client/src/components/TreeView/TreeViewToggle.js"));
var _TreeViewTooManyItem = _interopRequireDefault(__webpack_require__(/*! ./TreeViewTooManyItem */ "./client/src/components/TreeView/TreeViewTooManyItem.js"));
var _treeViewHooks = __webpack_require__(/*! ./treeViewHooks */ "./client/src/components/TreeView/treeViewHooks.js");
var _treeViewStore = __webpack_require__(/*! ./treeViewStore */ "./client/src/components/TreeView/treeViewStore.js");
var _treeViewUtils = __webpack_require__(/*! ./treeViewUtils */ "./client/src/components/TreeView/treeViewUtils.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const BADGE_STATUS_BY_FLAG_KEY = {
  addedtodraft: 'draft',
  archived: 'archived',
  deletedonlive: 'archived',
  modified: 'modified',
  removedfromdraft: 'archived'
};
const TreeViewItems = ({
  parentId,
  parentItem = null
}) => {
  const {
    store,
    fetchChildren,
    onShowAsList
  } = (0, _react.useContext)(_TreeViewContext.default);
  const childIds = (0, _treeViewStore.useTreeValue)(store, tree => tree.childIds[parentId]);
  const childrenStatus = (0, _treeViewStore.useTreeValue)(store, tree => tree.status[parentId]);
  const isParentLimited = Boolean(parentItem && parentItem.limited);
  const haveChildrenFailed = childrenStatus === _TreeViewConstants.STATUS.FAILED;
  const areChildrenAwaited = !childIds && !haveChildrenFailed;
  const areChildrenNeeded = !isParentLimited && !childIds && !childrenStatus;
  (0, _treeViewHooks.useLoadChildren)(store, parentId, fetchChildren, areChildrenNeeded);
  if (isParentLimited) {
    return _react.default.createElement(_TreeViewTooManyItem.default, {
      item: parentItem,
      onShowAsList: onShowAsList
    });
  }
  if (haveChildrenFailed) {
    const handleRetry = () => (0, _TreeViewActions.loadChildren)(store, parentId, fetchChildren);
    return _react.default.createElement(_TreeViewFailedItem.default, {
      onRetry: handleRetry
    });
  }
  if (areChildrenAwaited) {
    return _react.default.createElement(_TreeViewLoadingItem.default, null);
  }
  return childIds.map(id => _react.default.createElement(MemoTreeViewItem, {
    key: id,
    id: id
  }));
};
exports.TreeViewItems = TreeViewItems;
TreeViewItems.propTypes = {
  parentId: _propTypes.default.number.isRequired,
  parentItem: _treeViewUtils.itemPropType
};
const TreeViewItem = ({
  id
}) => {
  const {
    store,
    onOpen
  } = (0, _react.useContext)(_TreeViewContext.default);
  const item = (0, _treeViewStore.useTreeValue)(store, tree => tree.items[id]);
  const childIds = (0, _treeViewStore.useTreeValue)(store, tree => tree.childIds[id]);
  const isItemExpanded = (0, _treeViewStore.useTreeValue)(store, tree => tree.expanded.includes(id));
  const isItemCurrent = (0, _treeViewStore.useTreeValue)(store, tree => tree.currentId === id);
  const isItemHighlighted = (0, _treeViewStore.useTreeValue)(store, tree => (0, _TreeViewSelectors.getHighlightedId)(tree) === id);
  if (!item) {
    return null;
  }
  const hasChildren = childIds ? childIds.length > 0 : Boolean(item.hasChildren) || isItemExpanded;
  const isItemParent = Boolean(item.limited) || hasChildren;
  const isExpandedParent = isItemParent && isItemExpanded;
  const canViewItem = item.canView !== false;
  const canEditItem = item.canEdit !== false;
  const isItemDisabled = !canViewItem || !canEditItem;
  const statusFlags = Array.isArray(item.statusFlags) ? item.statusFlags : [];
  const handleToggle = () => isItemExpanded ? (0, _TreeViewActions.collapseItem)(store, id) : (0, _TreeViewActions.expandItem)(store, id);
  const handleClick = event => {
    if (!(0, _treeViewUtils.isPlainClick)(event)) {
      return;
    }
    if (canViewItem) {
      onOpen(item, event);
    } else {
      event.preventDefault();
    }
  };
  return _react.default.createElement("li", {
    className: (0, _classnames.default)('tree-view__item', {
      'tree-view__item--expanded': isExpandedParent
    }, item.classes),
    "data-id": id,
    "data-recordtype": item.recordClass
  }, isItemParent && _react.default.createElement(_TreeViewToggle.default, {
    title: item.treeTitle,
    isExpanded: isExpandedParent,
    onClick: handleToggle
  }), _react.default.createElement("a", {
    className: (0, _classnames.default)('tree-view__link', statusFlags.map(flag => `tree-view__link--status-${flag.key}`), {
      'tree-view__link--current': isItemHighlighted,
      'tree-view__link--disabled': isItemDisabled
    }),
    href: item.editUrl,
    title: item.tooltip,
    "aria-current": isItemCurrent ? 'page' : undefined,
    onClick: handleClick
  }, _react.default.createElement("span", {
    className: (0, _classnames.default)('tree-view__icon', item.iconClasses),
    "aria-hidden": "true"
  }), _react.default.createElement("span", {
    className: "tree-view__title"
  }, item.treeTitle), statusFlags.map(flag => _react.default.createElement(_StatusBadge.default, {
    key: flag.key,
    status: BADGE_STATUS_BY_FLAG_KEY[flag.key],
    text: flag.text
  }))), isExpandedParent && _react.default.createElement("ul", {
    className: "tree-view__group"
  }, _react.default.createElement(TreeViewItems, {
    parentId: id,
    parentItem: item
  })));
};
TreeViewItem.propTypes = {
  id: _propTypes.default.number.isRequired
};
const MemoTreeViewItem = (0, _react.memo)(TreeViewItem);

/***/ }),

/***/ "./client/src/components/TreeView/TreeViewLoadingItem.js":
/*!***************************************************************!*\
  !*** ./client/src/components/TreeView/TreeViewLoadingItem.js ***!
  \***************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const TreeViewLoadingItem = () => _react.default.createElement("li", {
  className: "tree-view__item tree-view__item--loading"
}, _i18n.default._t('Admin.TREEVIEW_LOADING', 'Loading...'));
var _default = exports["default"] = TreeViewLoadingItem;

/***/ }),

/***/ "./client/src/components/TreeView/TreeViewReducer.js":
/*!***********************************************************!*\
  !*** ./client/src/components/TreeView/TreeViewReducer.js ***!
  \***********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = treeViewReducer;
exports.initialTreeState = void 0;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _deepFreezeStrict = _interopRequireDefault(__webpack_require__(/*! deep-freeze-strict */ "./node_modules/deep-freeze-strict/index.js"));
var _TreeViewActionTypes = _interopRequireDefault(__webpack_require__(/*! ./TreeViewActionTypes */ "./client/src/components/TreeView/TreeViewActionTypes.js"));
var _TreeViewConstants = __webpack_require__(/*! ./TreeViewConstants */ "./client/src/components/TreeView/TreeViewConstants.js");
var _TreeViewSelectors = __webpack_require__(/*! ./TreeViewSelectors */ "./client/src/components/TreeView/TreeViewSelectors.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const initialTreeState = exports.initialTreeState = (0, _deepFreezeStrict.default)({
  items: {},
  childIds: {},
  status: {},
  expanded: [],
  isTitleRowCollapsed: false,
  scrollTop: 0,
  currentId: null,
  isRevealing: false,
  isRevealFailed: false,
  revealCount: 0,
  reloadKey: null,
  pendingId: null,
  openCount: 0
});
function dropKeys(object, keys) {
  const presentKeys = keys.filter(key => Object.prototype.hasOwnProperty.call(object, key));
  if (!presentKeys.length) {
    return object;
  }
  const result = {
    ...object
  };
  presentKeys.forEach(key => {
    delete result[key];
  });
  return result;
}
function updateTree(tree, changes) {
  const hasChanged = Object.keys(changes).some(key => changes[key] !== tree[key]);
  return hasChanged ? {
    ...tree,
    ...changes
  } : tree;
}
function dropId(ids, id) {
  return ids.includes(id) ? ids.filter(otherId => otherId !== id) : ids;
}
function addOnce(ids, newIds) {
  return newIds.reduce((result, id) => result.includes(id) ? result : [...result, id], ids);
}
function getRemovedIds(items, childIds, keptIds) {
  const removedIds = new Set();
  const queue = Object.keys(items).map(Number).filter(id => {
    const siblingIds = childIds[items[id].parentId];
    return Boolean(siblingIds) && !siblingIds.includes(id) && !keptIds.includes(id);
  });
  while (queue.length) {
    const id = queue.pop();
    if (!removedIds.has(id)) {
      removedIds.add(id);
      queue.push(...(childIds[id] || []));
    }
  }
  return [...removedIds];
}
function receiveChildren(tree, parentId, received) {
  const items = {
    ...tree.items
  };
  const childIds = {
    ...tree.childIds
  };
  const unlimitedIds = [];
  received.forEach(item => {
    const previous = items[item.id];
    if (previous && previous.parentId !== parentId && childIds[previous.parentId]) {
      childIds[previous.parentId] = dropId(childIds[previous.parentId], item.id);
    }
    if (previous && previous.limited && !item.limited) {
      delete childIds[item.id];
      unlimitedIds.push(item.id);
    }
    items[item.id] = {
      ...item,
      parentId
    };
  });
  childIds[parentId] = received.map(item => item.id);
  const removedIds = getRemovedIds(items, childIds, (0, _TreeViewSelectors.getStoredChain)({
    items
  }, tree.currentId) || []);
  removedIds.forEach(id => {
    delete items[id];
    delete childIds[id];
  });
  return {
    ...tree,
    items,
    childIds,
    status: dropKeys(tree.status, [parentId, ...unlimitedIds, ...removedIds])
  };
}
function receivePath(tree, ancestorIds) {
  return updateTree(tree, {
    isTitleRowCollapsed: false,
    expanded: addOnce(tree.expanded, (0, _TreeViewSelectors.dropTopLevel)(ancestorIds)),
    isRevealing: false
  });
}
function reload(tree, {
  reloadKey,
  parentIds = null
}) {
  const isReloaded = id => parentIds === null || parentIds.includes(id);
  const areChildrenKept = id => id === _TreeViewConstants.TOP_LEVEL_ID || tree.expanded.includes(id) && (0, _TreeViewSelectors.isItemShown)(tree, id);
  const droppedKeys = Object.keys(tree.childIds).filter(id => isReloaded(Number(id)) && !areChildrenKept(Number(id)));
  return updateTree(tree, {
    reloadKey,
    childIds: dropKeys(tree.childIds, droppedKeys),
    status: dropKeys(tree.status, Object.keys(tree.status).filter(id => isReloaded(Number(id))))
  });
}
function reduceTree(tree, action) {
  switch (action.type) {
    case _TreeViewActionTypes.default.FETCH_CHILDREN_REQUEST:
      return (0, _TreeViewSelectors.areChildrenLoading)(tree, action.parentId) ? tree : {
        ...tree,
        status: {
          ...tree.status,
          [action.parentId]: _TreeViewConstants.STATUS.LOADING
        }
      };
    case _TreeViewActionTypes.default.FETCH_CHILDREN_SUCCESS:
      return (0, _TreeViewSelectors.areChildrenLoading)(tree, action.parentId) ? receiveChildren(tree, action.parentId, action.items) : tree;
    case _TreeViewActionTypes.default.FETCH_CHILDREN_FAILURE:
      if (!(0, _TreeViewSelectors.areChildrenLoading)(tree, action.parentId)) {
        return tree;
      }
      return tree.childIds[action.parentId] ? {
        ...tree,
        status: dropKeys(tree.status, [action.parentId])
      } : {
        ...tree,
        status: {
          ...tree.status,
          [action.parentId]: _TreeViewConstants.STATUS.FAILED
        }
      };
    case _TreeViewActionTypes.default.EXPAND_ITEM:
      return action.id === _TreeViewConstants.TOP_LEVEL_ID ? updateTree(tree, {
        isTitleRowCollapsed: false
      }) : updateTree(tree, {
        expanded: addOnce(tree.expanded, [action.id])
      });
    case _TreeViewActionTypes.default.COLLAPSE_ITEM:
      return action.id === _TreeViewConstants.TOP_LEVEL_ID ? updateTree(tree, {
        isTitleRowCollapsed: true
      }) : updateTree(tree, {
        expanded: dropId(tree.expanded, action.id)
      });
    case _TreeViewActionTypes.default.SET_SCROLL:
      return updateTree(tree, {
        scrollTop: action.scrollTop
      });
    case _TreeViewActionTypes.default.REVEAL_REQUEST:
      return updateTree(tree, {
        currentId: action.id,
        isRevealing: action.id !== null,
        isRevealFailed: false,
        pendingId: action.id === tree.currentId ? tree.pendingId : null,
        revealCount: tree.revealCount + 1
      });
    case _TreeViewActionTypes.default.REVEAL_SUCCESS:
      return tree.isRevealing && tree.revealCount === action.revealCount ? receivePath(tree, action.ancestorIds) : tree;
    case _TreeViewActionTypes.default.REVEAL_FAILURE:
      return tree.isRevealing && tree.revealCount === action.revealCount ? updateTree(tree, {
        isRevealing: false,
        isRevealFailed: true
      }) : tree;
    case _TreeViewActionTypes.default.RELOAD_REQUEST:
      return reload(tree, action);
    case _TreeViewActionTypes.default.OPEN_REQUEST:
      return {
        ...tree,
        pendingId: action.id,
        openCount: tree.openCount + 1
      };
    case _TreeViewActionTypes.default.OPEN_FAILURE:
      return action.openCount === tree.openCount ? updateTree(tree, {
        pendingId: null
      }) : tree;
    default:
      return tree;
  }
}
function treeViewReducer(tree = initialTreeState, action = {}) {
  const next = reduceTree(tree, action);
  return next === tree ? tree : (0, _deepFreezeStrict.default)(next);
}

/***/ }),

/***/ "./client/src/components/TreeView/TreeViewSelectors.js":
/*!*************************************************************!*\
  !*** ./client/src/components/TreeView/TreeViewSelectors.js ***!
  \*************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.areChildrenLoading = areChildrenLoading;
exports.areStoredAncestorsExpanded = areStoredAncestorsExpanded;
exports.dropTopLevel = dropTopLevel;
exports.getHighlightedId = getHighlightedId;
exports.getReloadParentIds = getReloadParentIds;
exports.getStoredAncestorIds = getStoredAncestorIds;
exports.getStoredChain = getStoredChain;
exports.getUnloadedChainParentIds = getUnloadedChainParentIds;
exports.isItemShown = isItemShown;
exports.isMissingFromLoadedChain = isMissingFromLoadedChain;
exports.isTitleRowExpandedIn = isTitleRowExpandedIn;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _TreeViewConstants = __webpack_require__(/*! ./TreeViewConstants */ "./client/src/components/TreeView/TreeViewConstants.js");
function dropTopLevel(ancestorIds) {
  return ancestorIds.filter(ancestorId => ancestorId !== _TreeViewConstants.TOP_LEVEL_ID);
}
function getChainLinks(chain) {
  return chain.slice(0, -1).map((parentId, index) => [parentId, chain[index + 1]]);
}
function areChildrenLoading(tree, parentId) {
  return tree.status[parentId] === _TreeViewConstants.STATUS.LOADING;
}
function areChildrenLoaded(tree, parentId) {
  return Boolean(tree.childIds[parentId]);
}
function isChildLinked(tree, [parentId, childId]) {
  return areChildrenLoaded(tree, parentId) && tree.childIds[parentId].includes(childId);
}
function getStoredChain({
  items
}, id) {
  const chain = [id];
  let item = items[id];
  while (item) {
    if (item.parentId === _TreeViewConstants.TOP_LEVEL_ID) {
      return [_TreeViewConstants.TOP_LEVEL_ID, ...chain];
    }
    if (chain.includes(item.parentId)) {
      return null;
    }
    chain.unshift(item.parentId);
    item = items[item.parentId];
  }
  return null;
}
function getStoredAncestorIds(tree, id) {
  const chain = getStoredChain(tree, id);
  const isChainComplete = Boolean(chain) && getChainLinks(chain).every(link => isChildLinked(tree, link));
  return isChainComplete ? chain.slice(1, -1) : null;
}
function isTitleRowExpandedIn(tree, titleRowText) {
  return !titleRowText || !tree.isTitleRowCollapsed;
}
function isItemShown(tree, id, isTitleRowExpanded = true) {
  const ancestorIds = getStoredAncestorIds(tree, id);
  return Boolean(ancestorIds) && isTitleRowExpanded && ancestorIds.every(ancestorId => tree.expanded.includes(ancestorId));
}
function getHighlightedId(tree) {
  return tree.pendingId === null ? tree.currentId : tree.pendingId;
}
function areStoredAncestorsExpanded(tree, id, isTitleRowExpanded = true) {
  const chain = getStoredChain(tree, id);
  return Boolean(chain) && isTitleRowExpanded && chain.slice(1, -1).every(ancestorId => tree.expanded.includes(ancestorId));
}
function isMissingFromLoadedChain(tree, id) {
  const chain = getStoredChain(tree, id);
  const links = chain ? getChainLinks(chain) : [];
  const areAllChildrenLoaded = links.every(([parentId]) => areChildrenLoaded(tree, parentId));
  const isEveryChildLinked = links.every(link => isChildLinked(tree, link));
  return Boolean(chain) && areAllChildrenLoaded && !isEveryChildLinked;
}
function getReloadParentIds(tree, reloadIds) {
  const parentIds = new Set();
  const queue = [...reloadIds];
  while (queue.length) {
    const id = queue.pop();
    if (!parentIds.has(id)) {
      parentIds.add(id);
      queue.push(...(tree.childIds[id] || []));
    }
  }
  reloadIds.filter(id => tree.items[id]).forEach(id => parentIds.add(tree.items[id].parentId));
  return [...parentIds];
}
function getUnloadedChainParentIds(tree, id, ancestorIds) {
  return getChainLinks([_TreeViewConstants.TOP_LEVEL_ID, ...dropTopLevel(ancestorIds), id]).filter(link => !isChildLinked(tree, link)).map(([parentId]) => parentId);
}

/***/ }),

/***/ "./client/src/components/TreeView/TreeViewToggle.js":
/*!**********************************************************!*\
  !*** ./client/src/components/TreeView/TreeViewToggle.js ***!
  \**********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const TreeViewToggle = ({
  title = '',
  isExpanded,
  onClick
}) => _react.default.createElement("button", {
  type: "button",
  className: "tree-view__toggle",
  "aria-expanded": isExpanded,
  "aria-label": _i18n.default.inject(_i18n.default._t('Admin.TREEVIEW_TOGGLE', 'Toggle children of {title}'), {
    title
  }),
  onClick: onClick
}, _react.default.createElement("span", {
  className: "font-icon-right-dir",
  "aria-hidden": "true"
}));
TreeViewToggle.propTypes = {
  title: _propTypes.default.string,
  isExpanded: _propTypes.default.bool.isRequired,
  onClick: _propTypes.default.func.isRequired
};
var _default = exports["default"] = TreeViewToggle;

/***/ }),

/***/ "./client/src/components/TreeView/TreeViewTooManyItem.js":
/*!***************************************************************!*\
  !*** ./client/src/components/TreeView/TreeViewTooManyItem.js ***!
  \***************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _treeViewUtils = __webpack_require__(/*! ./treeViewUtils */ "./client/src/components/TreeView/treeViewUtils.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const TreeViewTooManyItem = ({
  item,
  onShowAsList
}) => {
  const handleClick = event => {
    if ((0, _treeViewUtils.isPlainClick)(event)) {
      onShowAsList(item, event);
    }
  };
  const text = _i18n.default._t('Admin.TREEVIEW_TOO_MANY', 'Too many records ({link})');
  const [beforeLink, ...afterLink] = text.includes('{link}') ? text.split('{link}') : [`${text} `];
  return _react.default.createElement("li", {
    className: "tree-view__item tree-view__item--too-many"
  }, beforeLink, _react.default.createElement("a", {
    className: "tree-view__link",
    href: item.listViewUrl,
    onClick: handleClick
  }, _i18n.default._t('Admin.TREEVIEW_SHOW_AS_LIST', 'show as list')), afterLink.join(''));
};
TreeViewTooManyItem.propTypes = {
  item: _treeViewUtils.itemPropType.isRequired,
  onShowAsList: _propTypes.default.func.isRequired
};
var _default = exports["default"] = TreeViewTooManyItem;

/***/ }),

/***/ "./client/src/components/TreeView/treeViewHooks.js":
/*!*********************************************************!*\
  !*** ./client/src/components/TreeView/treeViewHooks.js ***!
  \*********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.useLoadChildren = useLoadChildren;
exports.useReloadOnKeyChange = useReloadOnKeyChange;
exports.useRestoreScroll = useRestoreScroll;
exports.useRevealCurrentItem = useRevealCurrentItem;
exports.useScrollToCurrentItem = useScrollToCurrentItem;
var _react = __webpack_require__(/*! react */ "./node_modules/react/index.js");
var _TreeViewActions = __webpack_require__(/*! ./TreeViewActions */ "./client/src/components/TreeView/TreeViewActions.js");
var _treeViewUtils = __webpack_require__(/*! ./treeViewUtils */ "./client/src/components/TreeView/treeViewUtils.js");
function useRevealCurrentItem(store, {
  currentId,
  fetchChildren,
  fetchPath
}) {
  const hasMountedRef = (0, _react.useRef)(false);
  const [, renderAgain] = (0, _react.useReducer)(count => count + 1, 0);
  (0, _react.useLayoutEffect)(() => {
    const tree = store.getState();
    const isMount = !hasMountedRef.current;
    hasMountedRef.current = true;
    const isRetryDue = tree.isRevealFailed && isMount;
    if (tree.currentId !== currentId || isRetryDue) {
      (0, _TreeViewActions.revealItem)(store, currentId, fetchChildren, fetchPath);
      if (isMount) {
        renderAgain();
      }
    }
  }, [store, currentId, fetchChildren, fetchPath]);
}
function useReloadOnKeyChange(store, {
  reloadKey,
  reloadIds,
  titleRowText,
  fetchChildren,
  fetchPath
}) {
  (0, _react.useLayoutEffect)(() => {
    if (store.getState().reloadKey !== reloadKey) {
      (0, _TreeViewActions.reloadTree)(store, reloadKey, {
        reloadIds,
        titleRowText,
        fetchChildren,
        fetchPath
      });
    }
  }, [store, reloadKey, reloadIds, titleRowText, fetchChildren, fetchPath]);
}
function useRestoreScroll(store, navRef) {
  (0, _react.useLayoutEffect)(() => {
    const nav = navRef.current;
    const scrollContainer = (0, _treeViewUtils.getScrollContainer)(nav);
    if (scrollContainer === document.scrollingElement) {
      return undefined;
    }
    scrollContainer.scrollTop = store.getState().scrollTop;
    return () => {
      if (nav.isConnected) {
        (0, _TreeViewActions.setScroll)(store, scrollContainer.scrollTop);
      }
    };
  }, [store, navRef]);
}
function useScrollToCurrentItem(navRef, currentId, isCurrentItemShown) {
  const scrolledIdRef = (0, _react.useRef)(null);
  (0, _react.useLayoutEffect)(() => {
    if (currentId === null) {
      scrolledIdRef.current = null;
    } else if (isCurrentItemShown && scrolledIdRef.current !== currentId) {
      scrolledIdRef.current = currentId;
      const link = navRef.current.querySelector(`[data-id="${currentId}"] > .tree-view__link`);
      if (link) {
        link.scrollIntoView({
          block: 'nearest'
        });
      }
    }
  }, [navRef, currentId, isCurrentItemShown]);
}
function useLoadChildren(store, parentId, fetchChildren, areChildrenNeeded) {
  (0, _react.useEffect)(() => {
    const tree = store.getState();
    if (areChildrenNeeded && !tree.childIds[parentId] && !tree.status[parentId]) {
      (0, _TreeViewActions.loadChildren)(store, parentId, fetchChildren);
    }
  }, [store, parentId, fetchChildren, areChildrenNeeded]);
}

/***/ }),

/***/ "./client/src/components/TreeView/treeViewStore.js":
/*!*********************************************************!*\
  !*** ./client/src/components/TreeView/treeViewStore.js ***!
  \*********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.getTreeStore = getTreeStore;
exports.treeStores = void 0;
exports.useTreeValue = useTreeValue;
var _react = __webpack_require__(/*! react */ "./node_modules/react/index.js");
var _TreeViewReducer = _interopRequireWildcard(__webpack_require__(/*! ./TreeViewReducer */ "./client/src/components/TreeView/TreeViewReducer.js"));
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const treeStores = exports.treeStores = new Map();
function createStore() {
  let state = _TreeViewReducer.initialTreeState;
  const listeners = new Set();
  return {
    getState: () => state,
    dispatch: action => {
      const next = (0, _TreeViewReducer.default)(state, action);
      if (next !== state) {
        state = next;
        listeners.forEach(listener => listener());
      }
    },
    subscribe: listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}
function getTreeStore(treeId) {
  if (!treeStores.has(treeId)) {
    treeStores.set(treeId, createStore());
  }
  return treeStores.get(treeId);
}
function useTreeValue(store, select) {
  return (0, _react.useSyncExternalStore)(store.subscribe, () => select(store.getState()));
}

/***/ }),

/***/ "./client/src/components/TreeView/treeViewUtils.js":
/*!*********************************************************!*\
  !*** ./client/src/components/TreeView/treeViewUtils.js ***!
  \*********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.getScrollContainer = getScrollContainer;
exports.isPlainClick = isPlainClick;
exports.itemPropType = void 0;
exports.parseItemId = parseItemId;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const itemPropType = exports.itemPropType = _propTypes.default.shape({
  id: _propTypes.default.number.isRequired,
  treeTitle: _propTypes.default.string,
  tooltip: _propTypes.default.string,
  recordClass: _propTypes.default.string,
  classes: _propTypes.default.string,
  iconClasses: _propTypes.default.string,
  statusFlags: _propTypes.default.arrayOf(_propTypes.default.shape({
    key: _propTypes.default.string.isRequired,
    text: _propTypes.default.string
  })),
  hasChildren: _propTypes.default.bool,
  limited: _propTypes.default.bool,
  listViewUrl: _propTypes.default.string,
  editUrl: _propTypes.default.string,
  canView: _propTypes.default.bool,
  canEdit: _propTypes.default.bool
});
function parseItemId(value) {
  return /^[1-9]\d*$/.test(String(value)) ? Number(value) : null;
}
function isPlainClick(event) {
  return event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
}
function getScrollContainer(element) {
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
    if (['auto', 'scroll'].includes(window.getComputedStyle(ancestor).overflowY)) {
      return ancestor;
    }
  }
  return document.scrollingElement || element;
}

/***/ }),

/***/ "./client/src/components/UnsavedChangesIndicator/UnsavedChangesIndicator.js":
/*!**********************************************************************************!*\
  !*** ./client/src/components/UnsavedChangesIndicator/UnsavedChangesIndicator.js ***!
  \**********************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _UnsavedChangesIndicatorTimer = __webpack_require__(/*! ./UnsavedChangesIndicatorTimer */ "./client/src/components/UnsavedChangesIndicator/UnsavedChangesIndicatorTimer.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const showComponent = level => ['notice', 'warning'].includes(level);
const UnsavedChangesIndicator = ({
  level = 'none',
  elapsedMinutes = 0
}) => {
  const prevLevelRef = (0, _react.useRef)(level);
  const ariaLive = (0, _react.useMemo)(() => {
    if (!showComponent(level)) {
      prevLevelRef.current = level;
      return 'off';
    }
    if (level !== prevLevelRef.current) {
      prevLevelRef.current = level;
      return 'polite';
    } else {
      return 'off';
    }
  }, [level, elapsedMinutes]);
  if (!showComponent(level)) {
    return null;
  }
  const mins = elapsedMinutes || '0';
  const message = _i18n.default.inject(_i18n.default._t('Admin.UNSAVED_CHANGES_FULL', 'Unsaved changes: {mins} mins'), {
    mins
  });
  const shortMessage = _i18n.default.inject(_i18n.default._t('Admin.UNSAVED_CHANGES_SHORT', '{mins} mins'), {
    mins
  });
  const icon = level === 'warning' ? 'font-icon-attention' : 'font-icon-info-circled';
  const className = `unsaved-changes-indicator unsaved-changes-indicator--${level}`;
  return _react.default.createElement("div", {
    className: className,
    title: message,
    role: "status",
    "aria-live": ariaLive
  }, _react.default.createElement("span", {
    className: `unsaved-changes-indicator__icon font-icon ${icon}`,
    "aria-hidden": "true"
  }), _react.default.createElement("span", {
    className: "unsaved-changes-indicator__full"
  }, message), _react.default.createElement("span", {
    className: "unsaved-changes-indicator__short",
    "aria-hidden": "true"
  }, shortMessage));
};
exports.Component = UnsavedChangesIndicator;
UnsavedChangesIndicator.propTypes = {
  level: _propTypes.default.oneOf(['none', 'notice', 'warning']),
  elapsedMinutes: _propTypes.default.number
};
var _default = exports["default"] = (0, _UnsavedChangesIndicatorTimer.withUnsavedChangesIndicatorTimer)(UnsavedChangesIndicator);

/***/ }),

/***/ "./client/src/components/UnsavedChangesIndicator/UnsavedChangesIndicatorTimer.js":
/*!***************************************************************************************!*\
  !*** ./client/src/components/UnsavedChangesIndicator/UnsavedChangesIndicatorTimer.js ***!
  \***************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.withUnsavedChangesIndicatorTimer = exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const UnsavedChangesIndicatorTimer = ({
  isDirty = false,
  minutes,
  UnsavedChangesIndicatorComponent
}) => {
  const [level, setLevel] = (0, _react.useState)('none');
  const [startTime, setStartTime] = (0, _react.useState)(null);
  const [elapsedMinutes, setElapsedMinutes] = (0, _react.useState)(0);
  const noticeMin = minutes.notice;
  const warningMin = minutes.warning;
  (0, _react.useEffect)(() => {
    if (!noticeMin && !warningMin) {
      return () => {};
    }
    if (!isDirty) {
      setStartTime(null);
      setLevel('none');
      setElapsedMinutes(0);
      return () => {};
    }
    let currentStartTime = startTime;
    if (currentStartTime === null) {
      currentStartTime = Date.now();
      setStartTime(currentStartTime);
    }
    const checkTimeSinceDirty = () => {
      const now = Date.now();
      const elapsedMs = now - currentStartTime;
      const currentMinutes = Math.floor(elapsedMs / 60000);
      setElapsedMinutes(prevElapsedMinutes => {
        if (currentMinutes > prevElapsedMinutes) {
          return currentMinutes;
        }
        return prevElapsedMinutes;
      });
      const warningMs = warningMin ? warningMin * 60000 : null;
      const noticeMs = noticeMin ? noticeMin * 60000 : null;
      if (warningMs && elapsedMs >= warningMs) {
        setLevel('warning');
      } else if (noticeMs && elapsedMs >= noticeMs) {
        setLevel('notice');
      }
    };
    const interval = setInterval(checkTimeSinceDirty, 1000);
    return () => clearInterval(interval);
  }, [isDirty, startTime, noticeMin, warningMin]);
  const componentProps = {
    level,
    elapsedMinutes
  };
  return _react.default.createElement(UnsavedChangesIndicatorComponent, componentProps);
};
UnsavedChangesIndicatorTimer.propTypes = {
  isDirty: _propTypes.default.bool,
  minutes: _propTypes.default.shape({
    notice: _propTypes.default.oneOfType([_propTypes.default.number]),
    warning: _propTypes.default.oneOfType([_propTypes.default.number])
  }).isRequired,
  UnsavedChangesIndicatorComponent: _propTypes.default.elementType.isRequired
};
const withUnsavedChangesIndicatorTimer = WrappedComponent => props => _react.default.createElement(UnsavedChangesIndicatorTimer, _extends({}, props, {
  UnsavedChangesIndicatorComponent: WrappedComponent
}));
exports.withUnsavedChangesIndicatorTimer = withUnsavedChangesIndicatorTimer;
var _default = exports["default"] = UnsavedChangesIndicatorTimer;

/***/ }),

/***/ "./client/src/components/UsedOnTable/UsedOnTable.js":
/*!**********************************************************!*\
  !*** ./client/src/components/UsedOnTable/UsedOnTable.js ***!
  \**********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _Loading = _interopRequireDefault(__webpack_require__(/*! components/Loading/Loading */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Loading/Loading.js"));
var _provideUsedOnData = _interopRequireDefault(__webpack_require__(/*! ./provideUsedOnData */ "./client/src/components/UsedOnTable/provideUsedOnData.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const UsedOnTable = ({
  usedOn,
  loading,
  error
}) => {
  const renderHeader = () => _react.default.createElement("thead", null, _react.default.createElement("tr", null, _react.default.createElement("th", {
    scope: "col",
    className: "used-on__col--index"
  }, _i18n.default._t('Admin.USED_ON_NUM', '#')), _react.default.createElement("th", {
    scope: "col",
    className: "used-on__col--title"
  }, _i18n.default._t('Admin.USED_ON', 'Used on'))));
  const renderRow = (data, index) => {
    const {
      id,
      type
    } = data;
    const rowData = data.ancestors ? [data].concat(data.ancestors).reverse() : [data].reverse();
    let cellLink = '#';
    let isFirst = true;
    const titleLinks = rowData.map((arr, i) => {
      let title = arr.title;
      const link = arr.link;
      if (title && title.length >= 25) {
        title = `${title.substring(0, 25).trim()}...`;
      }
      if (link) {
        cellLink = link;
      }
      const key = `${index}-${id}-${i}`;
      const cssClasses = ['used-on__title-item'];
      if (isFirst) {
        cssClasses.push('used-on__title-item--first');
        isFirst = false;
      }
      return _react.default.createElement("li", {
        className: (0, _classnames.default)(cssClasses),
        key: key
      }, title);
    });
    const key = `${index}-${id}`;
    return _react.default.createElement("tr", {
      key: key,
      className: "used-on__row"
    }, _react.default.createElement("td", {
      className: "used-on__col--index"
    }, _react.default.createElement("a", {
      href: cellLink,
      className: "used-on__cell-link"
    }, index + 1)), _react.default.createElement("td", {
      className: "used-on__col--title"
    }, _react.default.createElement("a", {
      href: cellLink,
      className: "used-on__cell-link"
    }, _react.default.createElement("ul", {
      className: "used-on__title-items"
    }, titleLinks), _react.default.createElement("span", {
      className: "used-on__type"
    }, type))));
  };
  const renderBody = () => {
    if (error || !usedOn || !usedOn.length) {
      let message = null;
      let classState = null;
      if (error) {
        message = _i18n.default.inject(_i18n.default._t('Admin.LOADING_ERROR', 'As error occured when loading the data: {message}'), {
          message: error
        });
        classState = 'error';
      } else if (loading) {
        message = _react.default.createElement(_Loading.default, null);
        classState = 'loading';
      } else {
        message = _i18n.default._t('Admin.NOT_USED', 'This file is currently not in use.');
        classState = 'empty';
      }
      const className = (0, _classnames.default)(['used-on__message', `used-on__message--${classState}`]);
      return _react.default.createElement("tbody", {
        "aria-live": "polite"
      }, _react.default.createElement("tr", null, _react.default.createElement("td", {
        className: className,
        colSpan: "3"
      }, message)));
    }
    return _react.default.createElement("tbody", {
      "aria-live": "polite"
    }, usedOn.map(renderRow));
  };
  return _react.default.createElement("table", {
    className: "table used-on__table"
  }, renderHeader(), renderBody());
};
exports.Component = UsedOnTable;
UsedOnTable.propTypes = {
  loading: _propTypes.default.bool,
  usedOn: _propTypes.default.arrayOf(_propTypes.default.shape({
    id: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.number]),
    title: _propTypes.default.string,
    type: _propTypes.default.string,
    link: _propTypes.default.string,
    ancestors: _propTypes.default.arrayOf(_propTypes.default.shape({
      title: _propTypes.default.string,
      link: _propTypes.default.string
    })).isRequired
  })),
  error: _propTypes.default.string
};
var _default = exports["default"] = (0, _provideUsedOnData.default)(UsedOnTable);

/***/ }),

/***/ "./client/src/components/UsedOnTable/provideUsedOnData.js":
/*!****************************************************************!*\
  !*** ./client/src/components/UsedOnTable/provideUsedOnData.js ***!
  \****************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactRedux = __webpack_require__(/*! react-redux */ "./node_modules/react-redux/dist/cjs/index.js");
var _usedOnActions = __webpack_require__(/*! state/usedOn/usedOnActions */ "./client/src/state/usedOn/usedOnActions.js");
var _useTabContext = __webpack_require__(/*! hooks/useTabContext */ "./client/src/hooks/useTabContext.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const provideUsedOnData = UsedOnTable => {
  const UsedOnDataProvider = ({
    identifier,
    loading,
    data,
    error,
    usedOn,
    forceFetch,
    tabContext,
    loadUsedOn: loadUsedOnAction
  }) => {
    const [haveFetchedData, setHaveFetchedData] = (0, _react.useState)(false);
    const fetchDataFromEndpoint = () => {
      const {
        method,
        url
      } = data.readUsageEndpoint || {};
      if (!haveFetchedData || forceFetch) {
        loadUsedOnAction(identifier, method, url);
      }
      setHaveFetchedData(true);
    };
    (0, _react.useEffect)(() => {
      if (tabContext && !tabContext.isOnActiveTab && !forceFetch) {
        return;
      }
      fetchDataFromEndpoint();
    }, [identifier, tabContext, forceFetch]);
    return _react.default.createElement(UsedOnTable, {
      loading: loading,
      usedOn: usedOn,
      error: error
    });
  };
  UsedOnDataProvider.propTypes = {
    identifier: _propTypes.default.string,
    loading: _propTypes.default.bool,
    data: _propTypes.default.oneOfType([_propTypes.default.array, _propTypes.default.shape({
      recordClass: _propTypes.default.string,
      recordId: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.number]),
      readUsageEndpoint: _propTypes.default.shape({
        url: _propTypes.default.string,
        method: _propTypes.default.string
      })
    })]),
    usedOn: _propTypes.default.array,
    forceFetch: _propTypes.default.bool
  };
  const mapStateToProps = (state, props) => {
    const {
      recordClass,
      recordId
    } = props.data;
    const identifier = recordClass && recordId ? `${recordClass}#${recordId}` : '';
    const usedState = state.usedOn;
    const loading = usedState.loading.includes(identifier);
    const usedOn = usedState.usedOn[identifier] || null;
    const error = usedState.errors[identifier] || null;
    return {
      identifier,
      loading,
      usedOn,
      error
    };
  };
  const ComponentWithTabContext = (0, _useTabContext.injectTabContext)(UsedOnDataProvider);
  const connectedUsedOnDataProvider = (0, _reactRedux.connect)(mapStateToProps, {
    loadUsedOn: _usedOnActions.loadUsedOn
  })(ComponentWithTabContext);
  connectedUsedOnDataProvider.Component = ComponentWithTabContext;
  return connectedUsedOnDataProvider;
};
var _default = exports["default"] = provideUsedOnData;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/VersionedBadge/VersionedBadge.js":
/*!******************************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/VersionedBadge/VersionedBadge.js ***!
  \******************************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.statuses = exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _Badge = _interopRequireDefault(__webpack_require__(/*! components/Badge/Badge */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/Badge/Badge.js"));
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const statuses = exports.statuses = ['draft', 'modified', 'live', 'archived'];
const toTitleCase = str => str.replace(/^\w/, c => c.toUpperCase());
const VersionedBadge = ({
  status,
  className
}) => {
  const props = {
    className: (0, _classnames.default)(className, 'versioned-badge', `versioned-badge--${status}`),
    message: _i18n.default._t(`ADMIN.${status.toUpperCase()}`, toTitleCase(status)),
    status: 'default'
  };
  return _react.default.createElement(_Badge.default, props);
};
VersionedBadge.propTypes = {
  status: _propTypes.default.oneOf(statuses).isRequired,
  className: _propTypes.default.string
};
var _default = exports["default"] = VersionedBadge;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/ViewModeToggle/ViewModeToggle.js":
/*!******************************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/ViewModeToggle/ViewModeToggle.js ***!
  \******************************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.Component = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactstrap = __webpack_require__(/*! reactstrap */ "./node_modules/reactstrap/esm/index.js");
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _reactRedux = __webpack_require__(/*! react-redux */ "./node_modules/react-redux/dist/cjs/index.js");
var _redux = __webpack_require__(/*! redux */ "./node_modules/redux/dist/cjs/redux.cjs");
var _ViewModeActions = __webpack_require__(/*! state/viewMode/ViewModeActions */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/viewMode/ViewModeActions.js");
var _ViewModeStates = __webpack_require__(/*! state/viewMode/ViewModeStates */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/viewMode/ViewModeStates.js");
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const ViewModeToggle = ({
  activeState,
  area,
  splitAvailable = true,
  onPreviewSelect,
  onEditSelect,
  onSplitSelect,
  editIconClass = 'font-icon-edit-write',
  previewIconClass = 'font-icon-eye',
  splitIconClass = 'font-icon-columns',
  dropdownToggleProps = {}
}) => {
  const [dropdownOpen, setDropdownOpen] = (0, _react.useState)(false);
  const getIconClass = () => {
    switch (activeState) {
      case _ViewModeStates.VIEW_MODE_STATES.EDIT:
        return editIconClass;
      case _ViewModeStates.VIEW_MODE_STATES.PREVIEW:
        return previewIconClass;
      default:
        return splitIconClass;
    }
  };
  const getTitle = () => {
    switch (activeState) {
      case _ViewModeStates.VIEW_MODE_STATES.EDIT:
        return _i18n.default._t('Admin.EDIT_MODE', 'Edit mode');
      case _ViewModeStates.VIEW_MODE_STATES.PREVIEW:
        return _i18n.default._t('Admin.PREVIEW_MODE', 'Preview mode');
      default:
        return _i18n.default._t('Admin.SPLIT_MODE', 'Split mode');
    }
  };
  const toggle = () => {
    window.setTimeout(() => {
      setDropdownOpen(prevState => !prevState);
    }, 0);
  };
  const handleSplitSelect = () => {
    onSplitSelect();
  };
  const handlePreviewSelect = () => {
    onPreviewSelect();
  };
  const handleEditSelect = () => {
    onEditSelect();
  };
  const renderSplitDropdownItem = () => {
    const itemClass = (0, _classnames.default)('btn', 'icon-view', 'first', {
      'viewmode-toggle__button': true,
      'viewmode-toggle--selected': activeState === _ViewModeStates.VIEW_MODE_STATES.SPLIT,
      disabled: !splitAvailable
    });
    return _react.default.createElement(_reactstrap.DropdownItem, {
      type: "button",
      disabled: !splitAvailable,
      className: itemClass,
      value: _ViewModeStates.VIEW_MODE_STATES.SPLIT,
      onClick: handleSplitSelect,
      id: "splitModeButton"
    }, _react.default.createElement("span", {
      className: splitIconClass,
      "aria-hidden": "true"
    }), _i18n.default._t('Admin.SPLIT_MODE', 'Split mode'));
  };
  const renderEditDropDownItem = () => {
    const itemClass = (0, _classnames.default)('btn', 'icon-view', 'last', 'viewmode-toggle__button', {
      'viewmode-toggle--selected': activeState === _ViewModeStates.VIEW_MODE_STATES.EDIT
    });
    return _react.default.createElement(_reactstrap.DropdownItem, {
      type: "button",
      className: itemClass,
      value: "content",
      onClick: handleEditSelect
    }, _react.default.createElement("span", {
      className: editIconClass,
      "aria-hidden": "true"
    }), _i18n.default._t('Admin.EDIT_MODE', 'Edit mode'));
  };
  const renderPreviewDropDownItem = () => {
    const itemClass = (0, _classnames.default)('btn', 'icon-view', 'viewmode-toggle__button', {
      'viewmode-toggle--selected': activeState === _ViewModeStates.VIEW_MODE_STATES.PREVIEW
    });
    return _react.default.createElement(_reactstrap.DropdownItem, {
      type: "button",
      className: itemClass,
      value: "preview",
      onClick: handlePreviewSelect
    }, _react.default.createElement("span", {
      className: previewIconClass,
      "aria-hidden": "true"
    }), _i18n.default._t('Admin.PREVIEW_MODE', 'Preview mode'));
  };
  if (area === _ViewModeStates.VIEW_MODE_STATES.EDIT && activeState === _ViewModeStates.VIEW_MODE_STATES.SPLIT) {
    return null;
  }
  const toggleClassName = (0, _classnames.default)('btn', 'viewmode-toggle__dropdown', dropdownToggleProps.classname);
  return _react.default.createElement(_reactstrap.Dropdown, {
    isOpen: dropdownOpen,
    toggle: toggle,
    className: "viewmode-toggle"
  }, _react.default.createElement(_reactstrap.DropdownToggle, _extends({
    className: toggleClassName,
    caret: true
  }, dropdownToggleProps), _react.default.createElement("span", {
    className: getIconClass(),
    "aria-hidden": "true"
  }), _react.default.createElement("span", {
    className: "viewmode-toggle__chosen-view-title"
  }, getTitle())), _react.default.createElement(_reactstrap.DropdownMenu, null, renderSplitDropdownItem(), renderEditDropDownItem(), renderPreviewDropDownItem(), !splitAvailable && _react.default.createElement("div", {
    className: "disabled-tooltip"
  }, _react.default.createElement("span", {
    className: "disabled-tooltip-span"
  }, _i18n.default._t('Admin.SCREEN_TOO_SMALL', 'Screen size too small')))));
};
exports.Component = ViewModeToggle;
ViewModeToggle.propTypes = {
  activeState: _propTypes.default.oneOf(Object.values(_ViewModeStates.VIEW_MODE_STATES)),
  area: _propTypes.default.string.isRequired,
  splitAvailable: _propTypes.default.bool,
  onPreviewSelect: _propTypes.default.func,
  onEditSelect: _propTypes.default.func,
  onSplitSelect: _propTypes.default.func,
  editIconClass: _propTypes.default.string,
  previewIconClass: _propTypes.default.string,
  splitIconClass: _propTypes.default.string
};
function mapStateToProps(state) {
  return {
    activeState: state.viewMode.activeState,
    splitAvailable: state.viewMode.splitAvailable
  };
}
function mapDispatchToProps(dispatch) {
  return {
    onSplitSelect() {
      dispatch((0, _ViewModeActions.selectSplitMode)());
    },
    onEditSelect() {
      dispatch((0, _ViewModeActions.selectEditMode)());
    },
    onPreviewSelect() {
      dispatch((0, _ViewModeActions.selectPreviewMode)());
    }
  };
}
var _default = exports["default"] = (0, _redux.compose)((0, _reactRedux.connect)(mapStateToProps, mapDispatchToProps))(ViewModeToggle);

/***/ }),

/***/ "./client/src/containers/AdminShell/AdminShell.js":
/*!********************************************************!*\
  !*** ./client/src/containers/AdminShell/AdminShell.js ***!
  \********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reactRouterDom = __webpack_require__(/*! react-router-dom */ "./node_modules/react-router-dom/dist/index.js");
var _reactQuery = __webpack_require__(/*! @tanstack/react-query */ "./node_modules/@tanstack/react-query/build/modern/index.cjs");
var _Config = _interopRequireDefault(__webpack_require__(/*! lib/Config */ "./client/src/lib/Config.js"));
var _api = __webpack_require__(/*! ./api */ "./client/src/containers/AdminShell/api.js");
var _ListScreen = _interopRequireDefault(__webpack_require__(/*! ./ListScreen */ "./client/src/containers/AdminShell/ListScreen.js"));
var _EditScreen = _interopRequireDefault(__webpack_require__(/*! ./EditScreen */ "./client/src/containers/AdminShell/EditScreen.js"));
var _FormEditScreen = _interopRequireDefault(__webpack_require__(/*! ./FormEditScreen */ "./client/src/containers/AdminShell/FormEditScreen.js"));
var _ComponentBoundary = _interopRequireDefault(__webpack_require__(/*! ./ComponentBoundary */ "./client/src/containers/AdminShell/ComponentBoundary.js"));
var _moduleLoader = __webpack_require__(/*! ./moduleLoader */ "./client/src/containers/AdminShell/moduleLoader.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const getSectionPath = url => {
  const basename = _Config.default.get('routerBase');
  const path = url.startsWith(basename) ? url.slice(basename.length) : url;
  return `/${path.replace(/^\/+|\/+$/g, '')}`;
};
const findSection = (items, pathname) => items.find(item => {
  const sectionPath = getSectionPath(item.url);
  return pathname === sectionPath || pathname.startsWith(`${sectionPath}/`);
});
const ModelSection = ({
  section,
  sectionPath,
  view,
  id
}) => {
  const [searchParams] = (0, _reactRouterDom.useSearchParams)();
  const resources = section.resources || [];
  const resource = resources.find(entry => entry.name === searchParams.get('resource')) || resources[0];
  if (resource.singleton) {
    return _react.default.createElement(_FormEditScreen.default, {
      key: resource.name,
      recordUrl: `${_Config.default.get('apiUrl')}/${resource.name}`
    });
  }
  if (view === 'edit' && id) {
    return _react.default.createElement(_EditScreen.default, {
      resource: resource.name,
      id: id,
      sectionPath: sectionPath
    });
  }
  if (view === 'add') {
    return _react.default.createElement("p", null, "Creating records is not built in this run.");
  }
  return _react.default.createElement("div", null, resources.length > 1 && _react.default.createElement("nav", null, resources.map(entry => _react.default.createElement(_reactRouterDom.NavLink, {
    key: entry.name,
    to: `${sectionPath}?resource=${entry.name}`
  }, entry.title))), _react.default.createElement(_ListScreen.default, {
    resource: resource.name,
    sectionPath: sectionPath
  }));
};
const renderSection = (section, pathname) => {
  const sectionPath = getSectionPath(section.url);
  const [view, id] = pathname.slice(sectionPath.length).split('/').filter(Boolean);
  if (section.componentFile) {
    const FileComponent = (0, _moduleLoader.lazyComponent)(section.componentFile);
    return _react.default.createElement(_ComponentBoundary.default, {
      key: section.code,
      url: section.componentFile,
      fallback: _react.default.createElement("p", {
        role: "alert"
      }, `${section.title}: the component failed to load`)
    }, _react.default.createElement(_react.Suspense, {
      fallback: "Loading..."
    }, _react.default.createElement(FileComponent, {
      section: section,
      resources: section.resources,
      sectionPath: sectionPath,
      view: view,
      id: id
    })));
  }
  const Registered = window.ss.shell.sectionComponents[section.component];
  if (section.type === 'component' && Registered) {
    return _react.default.createElement(Registered, {
      section: section,
      resources: section.resources,
      sectionPath: sectionPath,
      view: view,
      id: id
    });
  }
  if (section.type === 'model' || section.type === 'component' && (section.resources || []).length > 0) {
    return _react.default.createElement(ModelSection, {
      section: section,
      sectionPath: sectionPath,
      view: view,
      id: id
    });
  }
  if (section.type === 'link') {
    return _react.default.createElement("p", null, _react.default.createElement("a", {
      href: section.url
    }, section.title));
  }
  return _react.default.createElement("p", null, `${section.title}: not converted in the PoC`);
};
const ShellLayout = () => {
  const {
    pathname
  } = (0, _reactRouterDom.useLocation)();
  const {
    data,
    isLoading,
    error
  } = (0, _reactQuery.useQuery)({
    queryKey: ['menu'],
    queryFn: () => (0, _api.callApi)('GET', `${_Config.default.get('apiUrl')}/admin/menu`)
  });
  if (isLoading) {
    return _react.default.createElement("p", null, "Loading");
  }
  if (error) {
    return _react.default.createElement("p", {
      role: "alert"
    }, error.message);
  }
  const section = findSection(data.items, pathname);
  return _react.default.createElement("div", {
    className: "admin-shell"
  }, _react.default.createElement("nav", {
    "aria-label": "Main menu"
  }, _react.default.createElement("ul", null, data.items.map(item => _react.default.createElement("li", {
    key: item.code
  }, _react.default.createElement(_reactRouterDom.NavLink, {
    to: getSectionPath(item.url)
  }, item.title))))), _react.default.createElement("main", null, section ? renderSection(section, pathname) : _react.default.createElement("p", null, "Choose a section")));
};
const AdminShell = () => {
  const [queryClient] = (0, _react.useState)(() => new _reactQuery.QueryClient());
  const [router] = (0, _react.useState)(() => (0, _reactRouterDom.createBrowserRouter)([{
    path: '*',
    element: _react.default.createElement(ShellLayout, null)
  }], {
    basename: _Config.default.get('routerBase')
  }));
  return _react.default.createElement(_reactQuery.QueryClientProvider, {
    client: queryClient
  }, _react.default.createElement(_reactRouterDom.RouterProvider, {
    router: router
  }));
};
var _default = exports["default"] = AdminShell;

/***/ }),

/***/ "./client/src/containers/AdminShell/CollectionActions.js":
/*!***************************************************************!*\
  !*** ./client/src/containers/AdminShell/CollectionActions.js ***!
  \***************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _Config = _interopRequireDefault(__webpack_require__(/*! lib/Config */ "./client/src/lib/Config.js"));
var _api = __webpack_require__(/*! ./api */ "./client/src/containers/AdminShell/api.js");
var _JobProgress = _interopRequireDefault(__webpack_require__(/*! ./JobProgress */ "./client/src/containers/AdminShell/JobProgress.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const ALLOWED_ACTIONS = ['export'];
const toLabel = name => name.charAt(0).toUpperCase() + name.slice(1).replace(/-/g, ' ');
const CollectionActions = ({
  module,
  resource
}) => {
  const [job, setJob] = (0, _react.useState)(null);
  const [message, setMessage] = (0, _react.useState)('');
  const [isBusy, setIsBusy] = (0, _react.useState)(false);
  const root = window.ss.shell && window.ss.shell.root || {};
  const entry = (((root.modules || {})[module] || {}).resources || {})[resource] || {};
  const names = (entry.collectionActions || []).filter(name => ALLOWED_ACTIONS.includes(name));
  const run = async name => {
    setMessage('');
    setIsBusy(true);
    try {
      const body = await (0, _api.callApi)('POST', `${_Config.default.get('apiUrl')}/${module}/${resource}:${name}`, {});
      setJob(body && body.id && body.links ? body : null);
    } catch (caught) {
      setMessage(caught.message);
    }
    setIsBusy(false);
  };
  return _react.default.createElement("div", {
    className: "collection-actions"
  }, names.map(name => _react.default.createElement("button", {
    key: name,
    type: "button",
    className: "btn btn-outline-secondary",
    disabled: isBusy,
    onClick: () => run(name)
  }, toLabel(name))), message && _react.default.createElement("p", {
    role: "alert"
  }, message), _react.default.createElement(_JobProgress.default, {
    job: job
  }));
};
CollectionActions.propTypes = {
  module: _propTypes.default.string.isRequired,
  resource: _propTypes.default.string.isRequired
};
var _default = exports["default"] = CollectionActions;

/***/ }),

/***/ "./client/src/containers/AdminShell/ComponentBoundary.js":
/*!***************************************************************!*\
  !*** ./client/src/containers/AdminShell/ComponentBoundary.js ***!
  \***************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
class ComponentBoundary extends _react.default.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false
    };
  }
  static getDerivedStateFromError() {
    return {
      hasError: true
    };
  }
  componentDidCatch(error) {
    console.error(`The component file ${this.props.url} failed`, error);
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}
ComponentBoundary.propTypes = {
  fallback: _propTypes.default.node,
  url: _propTypes.default.string.isRequired,
  children: _propTypes.default.node
};
var _default = exports["default"] = ComponentBoundary;

/***/ }),

/***/ "./client/src/containers/AdminShell/EditScreen.js":
/*!********************************************************!*\
  !*** ./client/src/containers/AdminShell/EditScreen.js ***!
  \********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactRouterDom = __webpack_require__(/*! react-router-dom */ "./node_modules/react-router-dom/dist/index.js");
var _Config = _interopRequireDefault(__webpack_require__(/*! lib/Config */ "./client/src/lib/Config.js"));
var _FormEditScreen = _interopRequireDefault(__webpack_require__(/*! ./FormEditScreen */ "./client/src/containers/AdminShell/FormEditScreen.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const EditScreen = ({
  resource,
  id,
  sectionPath,
  onSaved
}) => {
  const [searchParams] = (0, _reactRouterDom.useSearchParams)();
  const variant = searchParams.get('variant') || '';
  const recordUrl = `${_Config.default.get('apiUrl')}/${resource}/${id}`;
  return _react.default.createElement("div", {
    className: "edit-screen"
  }, _react.default.createElement("p", null, _react.default.createElement(_reactRouterDom.Link, {
    to: sectionPath
  }, "Back to list")), _react.default.createElement(_FormEditScreen.default, {
    key: `${recordUrl}${variant}`,
    recordUrl: recordUrl,
    variant: variant,
    onSaved: onSaved
  }));
};
EditScreen.propTypes = {
  resource: _propTypes.default.string.isRequired,
  id: _propTypes.default.string.isRequired,
  sectionPath: _propTypes.default.string.isRequired,
  onSaved: _propTypes.default.func
};
var _default = exports["default"] = EditScreen;

/***/ }),

/***/ "./client/src/containers/AdminShell/ErrorList.js":
/*!*******************************************************!*\
  !*** ./client/src/containers/AdminShell/ErrorList.js ***!
  \*******************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const ErrorList = ({
  errors
}) => {
  if (!errors || errors.length === 0) {
    return null;
  }
  return _react.default.createElement("div", {
    role: "alert",
    className: "alert alert-danger"
  }, _react.default.createElement("ul", null, errors.map((error, index) => _react.default.createElement("li", {
    key: `${error.code}-${index}`
  }, error.value))));
};
ErrorList.propTypes = {
  errors: _propTypes.default.arrayOf(_propTypes.default.shape({
    code: _propTypes.default.string,
    value: _propTypes.default.string,
    field: _propTypes.default.string
  }))
};
var _default = exports["default"] = ErrorList;

/***/ }),

/***/ "./client/src/containers/AdminShell/FileScreen.js":
/*!********************************************************!*\
  !*** ./client/src/containers/AdminShell/FileScreen.js ***!
  \********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactRouterDom = __webpack_require__(/*! react-router-dom */ "./node_modules/react-router-dom/dist/index.js");
var _reactQuery = __webpack_require__(/*! @tanstack/react-query */ "./node_modules/@tanstack/react-query/build/modern/index.cjs");
var _Config = _interopRequireDefault(__webpack_require__(/*! lib/Config */ "./client/src/lib/Config.js"));
var _api = __webpack_require__(/*! ./api */ "./client/src/containers/AdminShell/api.js");
var _FormEditScreen = _interopRequireDefault(__webpack_require__(/*! ./FormEditScreen */ "./client/src/containers/AdminShell/FormEditScreen.js"));
var _HistoryView = _interopRequireDefault(__webpack_require__(/*! ./HistoryView */ "./client/src/containers/AdminShell/HistoryView.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const FOLDER_CLASS = 'SilverStripe\\Assets\\Folder';
const RESOURCE = 'assets/files';
const FileGrid = ({
  folderId,
  sectionPath
}) => {
  const url = `${_Config.default.get('apiUrl')}/${RESOURCE}?filter[ParentID]=${encodeURIComponent(folderId)}&limit=100`;
  const {
    data,
    isLoading,
    error
  } = (0, _reactQuery.useQuery)({
    queryKey: ['list', url],
    queryFn: () => (0, _api.callApi)('GET', url)
  });
  if (isLoading) {
    return _react.default.createElement("p", null, "Loading");
  }
  if (error) {
    return _react.default.createElement("p", {
      role: "alert"
    }, error.message);
  }
  if (data.items.length === 0) {
    return _react.default.createElement("p", null, "This folder is empty");
  }
  return _react.default.createElement("ul", {
    className: "file-grid",
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: '1rem',
      listStyle: 'none',
      padding: 0
    }
  }, data.items.map(item => {
    const isFolder = item.meta.className === FOLDER_CLASS;
    const to = isFolder ? `${sectionPath}?folder=${item.ID}` : `${sectionPath}/edit/${item.ID}?folder=${folderId}`;
    return _react.default.createElement("li", {
      key: item.ID,
      style: {
        width: '176px'
      }
    }, _react.default.createElement(_reactRouterDom.Link, {
      to: to
    }, _react.default.createElement("img", {
      src: item.meta.thumbnail,
      alt: "",
      width: "176",
      height: "132",
      style: {
        objectFit: 'cover'
      }
    }), _react.default.createElement("span", {
      style: {
        display: 'block'
      }
    }, `${isFolder ? 'Folder: ' : ''}${item.Title}`)));
  }));
};
const FileEdit = ({
  id,
  backTo
}) => {
  const [isHistoryShown, setIsHistoryShown] = (0, _react.useState)(false);
  const recordUrl = `${_Config.default.get('apiUrl')}/${RESOURCE}/${id}`;
  return _react.default.createElement("div", {
    className: "file-edit-screen"
  }, _react.default.createElement("p", null, _react.default.createElement(_reactRouterDom.Link, {
    to: backTo
  }, "Back to folder")), _react.default.createElement("button", {
    type: "button",
    onClick: () => setIsHistoryShown(!isHistoryShown)
  }, isHistoryShown ? 'Hide history' : 'History'), isHistoryShown && _react.default.createElement(_HistoryView.default, {
    recordUrl: recordUrl
  }), _react.default.createElement(_FormEditScreen.default, {
    key: id,
    recordUrl: recordUrl,
    variant: "file-editor"
  }));
};
const FileScreen = ({
  sectionPath,
  view,
  id
}) => {
  const [searchParams] = (0, _reactRouterDom.useSearchParams)();
  const folderId = searchParams.get('folder') || '0';
  const backTo = folderId === '0' ? sectionPath : `${sectionPath}?folder=${folderId}`;
  if (view === 'edit' && id) {
    return _react.default.createElement(FileEdit, {
      key: id,
      id: id,
      backTo: backTo
    });
  }
  return _react.default.createElement("div", {
    className: "file-screen"
  }, folderId !== '0' && _react.default.createElement("p", null, _react.default.createElement(_reactRouterDom.Link, {
    to: sectionPath
  }, "Top level")), _react.default.createElement(FileGrid, {
    key: folderId,
    folderId: folderId,
    sectionPath: sectionPath
  }));
};
FileGrid.propTypes = {
  folderId: _propTypes.default.string.isRequired,
  sectionPath: _propTypes.default.string.isRequired
};
FileEdit.propTypes = {
  id: _propTypes.default.string.isRequired,
  backTo: _propTypes.default.string.isRequired
};
FileScreen.propTypes = {
  sectionPath: _propTypes.default.string.isRequired,
  view: _propTypes.default.string,
  id: _propTypes.default.string
};
var _default = exports["default"] = FileScreen;

/***/ }),

/***/ "./client/src/containers/AdminShell/FormContext.js":
/*!*********************************************************!*\
  !*** ./client/src/containers/AdminShell/FormContext.js ***!
  \*********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.useFormValues = exports.useFormState = exports.useFieldValue = exports.useField = exports.FormContextProvider = exports.FieldSchemaContext = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const AdapterContext = (0, _react.createContext)(null);
const FieldSchemaContext = exports.FieldSchemaContext = (0, _react.createContext)({});
const useAdapter = () => {
  const adapter = (0, _react.useContext)(AdapterContext);
  if (!adapter) {
    throw new Error('A form hook was used outside a form context. Render the field inside a form adapter');
  }
  return adapter;
};
const useField = name => {
  const field = useAdapter().useField(name);
  const schema = (0, _react.useContext)(FieldSchemaContext)[name];
  return {
    ...field,
    schema
  };
};
exports.useField = useField;
const useFieldValue = name => useAdapter().useFieldValue(name);
exports.useFieldValue = useFieldValue;
const useFormState = () => useAdapter().useFormState();
exports.useFormState = useFormState;
const useFormValues = () => useAdapter().useFormValues();
exports.useFormValues = useFormValues;
const FormContextProvider = ({
  adapter,
  children
}) => _react.default.createElement(AdapterContext.Provider, {
  value: adapter
}, children);
exports.FormContextProvider = FormContextProvider;

/***/ }),

/***/ "./client/src/containers/AdminShell/FormEditScreen.js":
/*!************************************************************!*\
  !*** ./client/src/containers/AdminShell/FormEditScreen.js ***!
  \************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactQuery = __webpack_require__(/*! @tanstack/react-query */ "./node_modules/@tanstack/react-query/build/modern/index.cjs");
var _api = __webpack_require__(/*! ./api */ "./client/src/containers/AdminShell/api.js");
var _RhfAdapter = _interopRequireDefault(__webpack_require__(/*! ./RhfAdapter */ "./client/src/containers/AdminShell/RhfAdapter.js"));
var _SchemaForm = _interopRequireDefault(__webpack_require__(/*! ./SchemaForm */ "./client/src/containers/AdminShell/SchemaForm.js"));
var _ErrorList = _interopRequireDefault(__webpack_require__(/*! ./ErrorList */ "./client/src/containers/AdminShell/ErrorList.js"));
var _LayoutEntries = _interopRequireDefault(__webpack_require__(/*! ./LayoutEntries */ "./client/src/containers/AdminShell/LayoutEntries.js"));
var _Slot = _interopRequireDefault(__webpack_require__(/*! ./Slot */ "./client/src/containers/AdminShell/Slot.js"));
var _FormContext = __webpack_require__(/*! ./FormContext */ "./client/src/containers/AdminShell/FormContext.js");
var _extensions = __webpack_require__(/*! ./extensions */ "./client/src/containers/AdminShell/extensions.js");
var _schemaFields = __webpack_require__(/*! ./schemaFields */ "./client/src/containers/AdminShell/schemaFields.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const FormSlot = ({
  name,
  record
}) => {
  const values = (0, _FormContext.useFormValues)();
  const {
    isDirty
  } = (0, _FormContext.useFormState)();
  return _react.default.createElement(_Slot.default, {
    urls: record.meta.slots[name] || [],
    slotProps: {
      record,
      values,
      dirty: isDirty
    }
  });
};
FormSlot.propTypes = {
  name: _propTypes.default.string.isRequired,
  record: _propTypes.default.object.isRequired
};
const FormStatus = ({
  record,
  extensions
}) => {
  const {
    errors,
    isDirty,
    isSubmitting,
    submit
  } = (0, _FormContext.useFormState)();
  const coreActions = [{
    name: 'save',
    label: 'Save',
    onClick: () => submit(),
    disabled: !isDirty || isSubmitting
  }];
  const actions = (0, _extensions.applyExtensions)(extensions, 'updateRecordActions', coreActions, record);
  return _react.default.createElement(_react.default.Fragment, null, _react.default.createElement(_ErrorList.default, {
    errors: errors
  }), actions.map(({
    name,
    label,
    onClick,
    disabled
  }) => _react.default.createElement("button", {
    key: name,
    type: "button",
    className: "btn btn-primary",
    disabled: disabled,
    onClick: onClick
  }, label)), _react.default.createElement(FormSlot, {
    name: "actions",
    record: record
  }));
};
FormStatus.propTypes = {
  record: _propTypes.default.object,
  extensions: _propTypes.default.arrayOf(_propTypes.default.object).isRequired
};
const ConflictNotice = ({
  url,
  onReload,
  onFresh
}) => {
  const {
    submit
  } = (0, _FormContext.useFormState)();
  const overwrite = async () => {
    onFresh(await (0, _api.callApi)('GET', url));
    submit();
  };
  return _react.default.createElement("div", {
    role: "alert"
  }, _react.default.createElement("p", null, "This record changed since you opened it."), _react.default.createElement("button", {
    type: "button",
    className: "btn btn-secondary",
    onClick: onReload
  }, "Reload"), _react.default.createElement("button", {
    type: "button",
    className: "btn btn-danger",
    onClick: overwrite
  }, "Overwrite"));
};
ConflictNotice.propTypes = {
  url: _propTypes.default.string.isRequired,
  onReload: _propTypes.default.func.isRequired,
  onFresh: _propTypes.default.func.isRequired
};
const FormEditScreen = ({
  recordUrl,
  variant,
  onSaved
}) => {
  const queryClient = (0, _reactQuery.useQueryClient)();
  const [notice, setNotice] = (0, _react.useState)('');
  const [conflict, setConflict] = (0, _react.useState)(false);
  const tokenRef = (0, _react.useRef)(null);
  const query = variant ? `?variant=${encodeURIComponent(variant)}` : '';
  const schemaUrl = `${recordUrl}/schema${query}`;
  const patchUrl = `${recordUrl}${query}`;
  const {
    data,
    isLoading,
    error
  } = (0, _reactQuery.useQuery)({
    queryKey: ['schema', schemaUrl],
    queryFn: () => (0, _api.callApi)('GET', schemaUrl),
    structuralSharing: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false
  });
  const {
    data: record,
    isLoading: isRecordLoading
  } = (0, _reactQuery.useQuery)({
    queryKey: ['record', patchUrl],
    queryFn: () => (0, _api.callApi)('GET', patchUrl),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false
  });
  (0, _react.useEffect)(() => {
    if (data) {
      tokenRef.current = data.etag || null;
    }
  }, [data]);
  const extensions = (0, _extensions.useExtensions)(record ? record.meta.extensions : undefined);
  const defaultValues = (0, _react.useMemo)(() => data ? (0, _schemaFields.buildDefaultValues)((0, _schemaFields.normaliseFields)(data.schema.fields, data.state && data.state.fields)) : {}, [data]);
  const submit = async ({
    values,
    dirtyNames
  }) => {
    const body = dirtyNames.reduce((result, name) => ({
      ...result,
      [name]: values[name]
    }), {});
    if (dirtyNames.length === 0) {
      return {};
    }
    setNotice('');
    setConflict(false);
    let saved;
    try {
      const headers = tokenRef.current ? {
        'If-Match': tokenRef.current
      } : {};
      saved = await (0, _api.callApi)('PATCH', patchUrl, body, headers);
    } catch (caught) {
      if (caught instanceof _api.ApiError) {
        if (caught.status === 412) {
          setConflict(true);
          return {};
        }
        return {
          errors: caught.errors
        };
      }
      throw caught;
    }
    tokenRef.current = saved.meta && saved.meta.etag || null;
    queryClient.setQueryData(['record', patchUrl], saved);
    queryClient.invalidateQueries({
      queryKey: ['list']
    });
    if (Object.keys(body).includes('ClassName')) {
      await queryClient.invalidateQueries({
        queryKey: ['schema', schemaUrl]
      });
    }
    setNotice('Saved');
    if (onSaved) {
      onSaved();
    }
    const resolveResetValue = name => {
      if (saved[name] === null) {
        return '';
      }
      return name in saved ? saved[name] : defaultValues[name];
    };
    const resetValues = Object.keys(defaultValues).reduce((result, name) => ({
      ...result,
      [name]: resolveResetValue(name)
    }), {});
    return {
      resetValues
    };
  };
  const takeFresh = fresh => {
    tokenRef.current = fresh.meta && fresh.meta.etag || null;
    setConflict(false);
  };
  const reload = () => {
    setConflict(false);
    queryClient.invalidateQueries({
      queryKey: ['record', patchUrl]
    });
    queryClient.invalidateQueries({
      queryKey: ['schema', schemaUrl]
    });
  };
  if (isLoading || isRecordLoading || record && !extensions) {
    return _react.default.createElement("p", null, "Loading");
  }
  if (error) {
    return _react.default.createElement("p", {
      role: "alert"
    }, error.message);
  }
  return _react.default.createElement(_RhfAdapter.default, {
    defaultValues: defaultValues,
    onSubmit: submit
  }, _react.default.createElement(FormSlot, {
    name: "form-top",
    record: record
  }), _react.default.createElement(_SchemaForm.default, {
    schema: data.schema,
    state: data.state
  }), _react.default.createElement(FormSlot, {
    name: "form-bottom",
    record: record
  }), notice && _react.default.createElement("p", {
    role: "status"
  }, notice), conflict && _react.default.createElement(ConflictNotice, {
    onReload: reload,
    onFresh: takeFresh,
    url: patchUrl
  }), _react.default.createElement(FormStatus, {
    record: record,
    extensions: extensions || []
  }), _react.default.createElement(_LayoutEntries.default, {
    fields: data.schema.fields
  }));
};
FormEditScreen.propTypes = {
  recordUrl: _propTypes.default.string.isRequired,
  variant: _propTypes.default.string,
  onSaved: _propTypes.default.func
};
var _default = exports["default"] = FormEditScreen;

/***/ }),

/***/ "./client/src/containers/AdminShell/HistoryView.js":
/*!*********************************************************!*\
  !*** ./client/src/containers/AdminShell/HistoryView.js ***!
  \*********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactQuery = __webpack_require__(/*! @tanstack/react-query */ "./node_modules/@tanstack/react-query/build/modern/index.cjs");
var _api = __webpack_require__(/*! ./api */ "./client/src/containers/AdminShell/api.js");
var _RhfAdapter = _interopRequireDefault(__webpack_require__(/*! ./RhfAdapter */ "./client/src/containers/AdminShell/RhfAdapter.js"));
var _SchemaForm = _interopRequireDefault(__webpack_require__(/*! ./SchemaForm */ "./client/src/containers/AdminShell/SchemaForm.js"));
var _schemaFields = __webpack_require__(/*! ./schemaFields */ "./client/src/containers/AdminShell/schemaFields.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const VersionDetail = ({
  url
}) => {
  const {
    data,
    isLoading,
    error
  } = (0, _reactQuery.useQuery)({
    queryKey: ['version', url],
    queryFn: () => (0, _api.callApi)('GET', url),
    refetchOnWindowFocus: false
  });
  const defaultValues = (0, _react.useMemo)(() => data ? (0, _schemaFields.buildDefaultValues)((0, _schemaFields.normaliseFields)(data.schema.fields, data.state && data.state.fields)) : {}, [data]);
  if (isLoading) {
    return _react.default.createElement("p", null, "Loading");
  }
  if (error) {
    return _react.default.createElement("p", {
      role: "alert"
    }, error.message);
  }
  return _react.default.createElement(_RhfAdapter.default, {
    defaultValues: defaultValues,
    onSubmit: () => ({})
  }, _react.default.createElement(_SchemaForm.default, {
    schema: data.schema,
    state: data.state
  }));
};
VersionDetail.propTypes = {
  url: _propTypes.default.string.isRequired
};
const HistoryView = ({
  recordUrl
}) => {
  const [selected, setSelected] = (0, _react.useState)(null);
  const listUrl = `${recordUrl}/versions`;
  const {
    data,
    isLoading,
    error
  } = (0, _reactQuery.useQuery)({
    queryKey: ['versions', listUrl],
    queryFn: () => (0, _api.callApi)('GET', listUrl),
    refetchOnWindowFocus: false
  });
  if (isLoading) {
    return _react.default.createElement("p", null, "Loading");
  }
  if (error) {
    return _react.default.createElement("p", {
      role: "alert"
    }, error.message);
  }
  const detailUrl = selected && `${listUrl}/${selected.version}${selected.compareTo ? `?compareTo=${selected.compareTo}` : ''}`;
  return _react.default.createElement("div", {
    className: "history-view"
  }, _react.default.createElement("ul", null, data.items.map((item, index) => {
    const previous = data.items[index + 1];
    return _react.default.createElement("li", {
      key: item.version
    }, `Version ${item.version}: ${item.title} (${item.lastEdited}${item.published ? ', published' : ''}) `, _react.default.createElement("button", {
      type: "button",
      onClick: () => setSelected({
        version: item.version
      })
    }, "View"), previous && _react.default.createElement("button", {
      type: "button",
      onClick: () => setSelected({
        version: item.version,
        compareTo: previous.version
      })
    }, `Compare with version ${previous.version}`));
  })), selected && _react.default.createElement(VersionDetail, {
    key: detailUrl,
    url: detailUrl
  }));
};
HistoryView.propTypes = {
  recordUrl: _propTypes.default.string.isRequired
};
var _default = exports["default"] = HistoryView;

/***/ }),

/***/ "./client/src/containers/AdminShell/JobProgress.js":
/*!*********************************************************!*\
  !*** ./client/src/containers/AdminShell/JobProgress.js ***!
  \*********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactRouterDom = __webpack_require__(/*! react-router-dom */ "./node_modules/react-router-dom/dist/index.js");
var _reactQuery = __webpack_require__(/*! @tanstack/react-query */ "./node_modules/@tanstack/react-query/build/modern/index.cjs");
var _Config = _interopRequireDefault(__webpack_require__(/*! lib/Config */ "./client/src/lib/Config.js"));
var _api = __webpack_require__(/*! ./api */ "./client/src/containers/AdminShell/api.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const ACTIVE_STATUSES = ['queued', 'running'];
const JobProgress = ({
  job,
  interval = 1000
}) => {
  const [searchParams] = (0, _reactRouterDom.useSearchParams)();
  const id = job ? job.id : searchParams.get('job');
  const url = job ? job.links.self : `${_Config.default.get('apiUrl')}/admin/jobs/${id}`;
  const {
    data,
    error
  } = (0, _reactQuery.useQuery)({
    queryKey: ['job', String(id)],
    queryFn: () => (0, _api.callApi)('GET', url),
    enabled: Boolean(id),
    initialData: job || undefined,
    retry: false,
    refetchInterval: query => {
      if (query.state.status === 'error') {
        return false;
      }
      const current = query.state.data;
      return !current || ACTIVE_STATUSES.includes(current.status) ? interval : false;
    }
  });
  if (!id) {
    return null;
  }
  if (error) {
    return _react.default.createElement("p", {
      role: "alert"
    }, error.message);
  }
  if (!data) {
    return null;
  }
  const {
    status,
    progress = {},
    links = {}
  } = data;
  return _react.default.createElement("div", {
    className: "job-progress"
  }, _react.default.createElement("p", {
    role: "status"
  }, `${status}: ${progress.processed} / ${progress.total}`), status === 'complete' && links.result && _react.default.createElement("a", {
    href: links.result
  }, "Download"), status === 'failed' && _react.default.createElement("p", {
    role: "alert"
  }, "The job failed"));
};
JobProgress.propTypes = {
  job: _propTypes.default.shape({
    id: _propTypes.default.number.isRequired,
    status: _propTypes.default.string.isRequired,
    progress: _propTypes.default.shape({
      processed: _propTypes.default.number,
      total: _propTypes.default.number
    }),
    links: _propTypes.default.shape({
      self: _propTypes.default.string.isRequired,
      result: _propTypes.default.string
    }).isRequired
  }),
  interval: _propTypes.default.number
};
var _default = exports["default"] = JobProgress;

/***/ }),

/***/ "./client/src/containers/AdminShell/LayoutEntries.js":
/*!***********************************************************!*\
  !*** ./client/src/containers/AdminShell/LayoutEntries.js ***!
  \***********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactQuery = __webpack_require__(/*! @tanstack/react-query */ "./node_modules/@tanstack/react-query/build/modern/index.cjs");
var _Config = _interopRequireDefault(__webpack_require__(/*! lib/Config */ "./client/src/lib/Config.js"));
var _api = __webpack_require__(/*! ./api */ "./client/src/containers/AdminShell/api.js");
var _schemaFields = __webpack_require__(/*! ./schemaFields */ "./client/src/containers/AdminShell/schemaFields.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const SessionList = ({
  memberId
}) => {
  const queryClient = (0, _reactQuery.useQueryClient)();
  const listUrl = `${_Config.default.get('apiUrl')}/session-manager/login-sessions`;
  const queryKey = ['login-sessions', memberId];
  const {
    data,
    isLoading,
    error
  } = (0, _reactQuery.useQuery)({
    queryKey,
    queryFn: () => (0, _api.callApi)('GET', `${listUrl}?filter[MemberID]=${encodeURIComponent(memberId)}`),
    refetchOnWindowFocus: false
  });
  const remove = (0, _reactQuery.useMutation)({
    mutationFn: id => (0, _api.callApi)('DELETE', `${listUrl}/${id}`),
    onSuccess: () => queryClient.invalidateQueries({
      queryKey
    })
  });
  if (isLoading) {
    return _react.default.createElement("p", null, "Loading");
  }
  if (error || remove.error) {
    return _react.default.createElement("p", {
      role: "alert"
    }, (error || remove.error).message);
  }
  return _react.default.createElement("ul", {
    className: "shell-sessions"
  }, data.items.map(session => _react.default.createElement("li", {
    key: session.ID
  }, session.UserAgent, " (", session.IPAddress, "), last active ", session.LastAccessed, session.IsCurrent ? ' (this session)' : '', ' ', _react.default.createElement("button", {
    type: "button",
    className: "btn btn-outline-secondary",
    onClick: () => remove.mutate(session.ID)
  }, "Log out"))));
};
SessionList.propTypes = {
  memberId: _propTypes.default.number.isRequired
};
const ENTRY_COMPONENTS = {
  SessionManagerField: ({
    field
  }) => _react.default.createElement(SessionList, {
    memberId: field.data.layout.member
  })
};
const LayoutEntries = ({
  fields
}) => {
  const entries = (0, _schemaFields.flattenLeaves)(fields).filter(field => field.data && field.data.layout && ENTRY_COMPONENTS[field.component]);
  return entries.map(field => {
    const Entry = ENTRY_COMPONENTS[field.component];
    return _react.default.createElement("section", {
      key: field.id || field.name,
      className: "shell-layout-entry"
    }, _react.default.createElement("h3", null, field.title), _react.default.createElement(Entry, {
      field: field
    }));
  });
};
LayoutEntries.propTypes = {
  fields: _propTypes.default.array.isRequired
};
var _default = exports["default"] = LayoutEntries;

/***/ }),

/***/ "./client/src/containers/AdminShell/ListScreen.js":
/*!********************************************************!*\
  !*** ./client/src/containers/AdminShell/ListScreen.js ***!
  \********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactRouterDom = __webpack_require__(/*! react-router-dom */ "./node_modules/react-router-dom/dist/index.js");
var _reactQuery = __webpack_require__(/*! @tanstack/react-query */ "./node_modules/@tanstack/react-query/build/modern/index.cjs");
var _Config = _interopRequireDefault(__webpack_require__(/*! lib/Config */ "./client/src/lib/Config.js"));
var _api = __webpack_require__(/*! ./api */ "./client/src/containers/AdminShell/api.js");
var _ListTable = _interopRequireDefault(__webpack_require__(/*! ./ListTable */ "./client/src/containers/AdminShell/ListTable.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const PAGE_SIZE = 20;
const ListScreen = ({
  resource,
  sectionPath
}) => {
  const link = `${_Config.default.get('apiUrl')}/${resource}`;
  const [offset, setOffset] = (0, _react.useState)(0);
  const [text, setText] = (0, _react.useState)('');
  const [query, setQuery] = (0, _react.useState)('');
  const url = `${link}?limit=${PAGE_SIZE}&offset=${offset}${query ? `&q=${encodeURIComponent(query)}` : ''}`;
  const {
    data,
    isLoading,
    error
  } = (0, _reactQuery.useQuery)({
    queryKey: ['list', link, offset, query],
    queryFn: () => (0, _api.callApi)('GET', url)
  });
  const search = event => {
    event.preventDefault();
    setOffset(0);
    setQuery(text);
  };
  if (isLoading) {
    return _react.default.createElement("p", null, "Loading");
  }
  if (error) {
    return _react.default.createElement("p", {
      role: "alert"
    }, error.message);
  }
  return _react.default.createElement("div", {
    className: "list-screen"
  }, _react.default.createElement("form", {
    onSubmit: search
  }, _react.default.createElement("input", {
    type: "search",
    "aria-label": "Search",
    value: text,
    onChange: event => setText(event.target.value)
  }), _react.default.createElement("button", {
    type: "submit"
  }, "Search")), data.can && data.can.create && _react.default.createElement(_reactRouterDom.Link, {
    to: `${sectionPath}/add`
  }, "Add"), _react.default.createElement(_ListTable.default, {
    items: data.items,
    editPath: `${sectionPath}/edit`
  }), _react.default.createElement("p", null, `${data.total} records`), _react.default.createElement("button", {
    type: "button",
    disabled: offset === 0,
    onClick: () => setOffset(Math.max(0, offset - PAGE_SIZE))
  }, "Previous"), _react.default.createElement("button", {
    type: "button",
    disabled: offset + PAGE_SIZE >= data.total,
    onClick: () => setOffset(offset + PAGE_SIZE)
  }, "Next"));
};
ListScreen.propTypes = {
  resource: _propTypes.default.string.isRequired,
  sectionPath: _propTypes.default.string.isRequired
};
var _default = exports["default"] = ListScreen;

/***/ }),

/***/ "./client/src/containers/AdminShell/ListTable.js":
/*!*******************************************************!*\
  !*** ./client/src/containers/AdminShell/ListTable.js ***!
  \*******************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactRouterDom = __webpack_require__(/*! react-router-dom */ "./node_modules/react-router-dom/dist/index.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const HIDDEN_KEYS = ['meta', 'links'];
const ListTable = ({
  items,
  editPath
}) => {
  if (items.length === 0) {
    return _react.default.createElement("p", null, "No records");
  }
  const columns = Object.keys(items[0]).filter(key => !HIDDEN_KEYS.includes(key));
  return _react.default.createElement("table", {
    className: "table"
  }, _react.default.createElement("thead", null, _react.default.createElement("tr", null, columns.map(column => _react.default.createElement("th", {
    key: column
  }, column)))), _react.default.createElement("tbody", null, items.map(item => _react.default.createElement("tr", {
    key: item.ID
  }, columns.map(column => _react.default.createElement("td", {
    key: column
  }, column === 'ID' ? _react.default.createElement(_reactRouterDom.Link, {
    to: `${editPath}/${item.ID}`
  }, item.ID) : String(item[column] === null ? '' : item[column])))))));
};
ListTable.propTypes = {
  items: _propTypes.default.arrayOf(_propTypes.default.object).isRequired,
  editPath: _propTypes.default.string.isRequired
};
var _default = exports["default"] = ListTable;

/***/ }),

/***/ "./client/src/containers/AdminShell/PageScreen/PageActions.js":
/*!********************************************************************!*\
  !*** ./client/src/containers/AdminShell/PageScreen/PageActions.js ***!
  \********************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _Config = _interopRequireDefault(__webpack_require__(/*! lib/Config */ "./client/src/lib/Config.js"));
var _api = __webpack_require__(/*! ../api */ "./client/src/containers/AdminShell/api.js");
var _extensions = __webpack_require__(/*! ../extensions */ "./client/src/containers/AdminShell/extensions.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const PageActions = ({
  record,
  onChanged,
  extensions = []
}) => {
  const [message, setMessage] = (0, _react.useState)('');
  const [isBusy, setIsBusy] = (0, _react.useState)(false);
  const can = record.meta && record.meta.can || {};
  const status = record.meta && record.meta.status;
  const run = async action => {
    setMessage('');
    setIsBusy(true);
    try {
      await (0, _api.callApi)('POST', `${_Config.default.get('apiUrl')}/cms/pages/${record.ID}:${action}`, {});
    } catch (caught) {
      setMessage(caught.message);
      setIsBusy(false);
      return;
    }
    setIsBusy(false);
    onChanged();
  };
  const coreActions = [];
  if (can.publish) {
    coreActions.push({
      name: 'publish',
      label: 'Publish',
      onClick: () => run('publish')
    });
  }
  if (can.unpublish && status !== 'draft') {
    coreActions.push({
      name: 'unpublish',
      label: 'Unpublish',
      onClick: () => run('unpublish')
    });
  }
  const actions = (0, _extensions.applyExtensions)(extensions, 'updateRecordActions', coreActions, record);
  return _react.default.createElement("div", {
    className: "page-actions"
  }, actions.map(({
    name,
    label,
    onClick
  }) => _react.default.createElement("button", {
    key: name,
    type: "button",
    className: name === 'publish' ? 'btn btn-success' : 'btn btn-outline-secondary',
    disabled: isBusy,
    onClick: onClick
  }, label)), message && _react.default.createElement("p", {
    role: "alert"
  }, message));
};
PageActions.propTypes = {
  record: _propTypes.default.shape({
    ID: _propTypes.default.number.isRequired,
    meta: _propTypes.default.shape({
      status: _propTypes.default.string,
      can: _propTypes.default.object
    })
  }).isRequired,
  onChanged: _propTypes.default.func.isRequired,
  extensions: _propTypes.default.arrayOf(_propTypes.default.object)
};
var _default = exports["default"] = PageActions;

/***/ }),

/***/ "./client/src/containers/AdminShell/PageScreen/PageEditor.js":
/*!*******************************************************************!*\
  !*** ./client/src/containers/AdminShell/PageScreen/PageEditor.js ***!
  \*******************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactRouterDom = __webpack_require__(/*! react-router-dom */ "./node_modules/react-router-dom/dist/index.js");
var _reactQuery = __webpack_require__(/*! @tanstack/react-query */ "./node_modules/@tanstack/react-query/build/modern/index.cjs");
var _Config = _interopRequireDefault(__webpack_require__(/*! lib/Config */ "./client/src/lib/Config.js"));
var _api = __webpack_require__(/*! ../api */ "./client/src/containers/AdminShell/api.js");
var _FormEditScreen = _interopRequireDefault(__webpack_require__(/*! ../FormEditScreen */ "./client/src/containers/AdminShell/FormEditScreen.js"));
var _HistoryView = _interopRequireDefault(__webpack_require__(/*! ../HistoryView */ "./client/src/containers/AdminShell/HistoryView.js"));
var _PageActions = _interopRequireDefault(__webpack_require__(/*! ./PageActions */ "./client/src/containers/AdminShell/PageScreen/PageActions.js"));
var _extensions = __webpack_require__(/*! ../extensions */ "./client/src/containers/AdminShell/extensions.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const PageEditor = ({
  id,
  variant,
  sectionPath
}) => {
  const queryClient = (0, _reactQuery.useQueryClient)();
  const [isHistoryShown, setIsHistoryShown] = (0, _react.useState)(false);
  const recordUrl = `${_Config.default.get('apiUrl')}/cms/pages/${id}`;
  const {
    data,
    isLoading,
    error
  } = (0, _reactQuery.useQuery)({
    queryKey: ['page', recordUrl],
    queryFn: () => (0, _api.callApi)('GET', recordUrl)
  });
  const extensions = (0, _extensions.useExtensions)(data ? data.meta.extensions : undefined);
  const refetch = () => {
    queryClient.invalidateQueries({
      queryKey: ['page']
    });
    queryClient.invalidateQueries({
      queryKey: ['pagetree']
    });
  };
  if (isLoading || data && !extensions) {
    return _react.default.createElement("p", null, "Loading");
  }
  if (error) {
    return _react.default.createElement("p", {
      role: "alert"
    }, error.message);
  }
  return _react.default.createElement("div", {
    className: "page-editor"
  }, _react.default.createElement("h2", null, (0, _extensions.applyExtensions)(extensions, 'updateTitle', data.Title, data)), _react.default.createElement("p", null, `${data.meta.className} - ${data.meta.status || 'unknown'}`), _react.default.createElement("nav", {
    "aria-label": "Page forms"
  }, _react.default.createElement(_reactRouterDom.Link, {
    to: `${sectionPath}/edit/${id}`
  }, "Content"), ' ', _react.default.createElement(_reactRouterDom.Link, {
    to: `${sectionPath}/settings/${id}`
  }, "Settings")), _react.default.createElement(_PageActions.default, {
    record: data,
    extensions: extensions,
    onChanged: () => {
      queryClient.invalidateQueries({
        queryKey: ['schema']
      });
      refetch();
    }
  }), _react.default.createElement("button", {
    type: "button",
    onClick: () => setIsHistoryShown(!isHistoryShown)
  }, isHistoryShown ? 'Hide history' : 'History'), isHistoryShown && _react.default.createElement(_HistoryView.default, {
    key: id,
    recordUrl: recordUrl
  }), _react.default.createElement(_FormEditScreen.default, {
    key: `${id}${variant}`,
    recordUrl: recordUrl,
    variant: variant,
    onSaved: refetch
  }));
};
PageEditor.propTypes = {
  id: _propTypes.default.string.isRequired,
  variant: _propTypes.default.string,
  sectionPath: _propTypes.default.string.isRequired
};
var _default = exports["default"] = PageEditor;

/***/ }),

/***/ "./client/src/containers/AdminShell/PageScreen/PageScreen.js":
/*!*******************************************************************!*\
  !*** ./client/src/containers/AdminShell/PageScreen/PageScreen.js ***!
  \*******************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _PageTree = _interopRequireDefault(__webpack_require__(/*! ./PageTree */ "./client/src/containers/AdminShell/PageScreen/PageTree.js"));
var _PageEditor = _interopRequireDefault(__webpack_require__(/*! ./PageEditor */ "./client/src/containers/AdminShell/PageScreen/PageEditor.js"));
var _CollectionActions = _interopRequireDefault(__webpack_require__(/*! ../CollectionActions */ "./client/src/containers/AdminShell/CollectionActions.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const PageScreen = ({
  sectionPath,
  view,
  id
}) => _react.default.createElement("div", {
  className: "page-screen",
  style: {
    display: 'flex',
    gap: '1rem'
  }
}, _react.default.createElement("div", {
  style: {
    flex: '0 0 18rem'
  }
}, _react.default.createElement(_CollectionActions.default, {
  module: "cms",
  resource: "pages"
}), _react.default.createElement(_PageTree.default, {
  sectionPath: sectionPath,
  activeId: id
})), _react.default.createElement("div", {
  style: {
    flex: '1 1 auto'
  }
}, id && (view === 'edit' || view === 'settings') ? _react.default.createElement(_PageEditor.default, {
  id: id,
  variant: view === 'settings' ? 'settings' : '',
  sectionPath: sectionPath
}) : _react.default.createElement("p", null, "Choose a page")));
PageScreen.propTypes = {
  sectionPath: _propTypes.default.string.isRequired,
  view: _propTypes.default.string,
  id: _propTypes.default.string
};
var _default = exports["default"] = PageScreen;

/***/ }),

/***/ "./client/src/containers/AdminShell/PageScreen/PageTree.js":
/*!*****************************************************************!*\
  !*** ./client/src/containers/AdminShell/PageScreen/PageTree.js ***!
  \*****************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactRouterDom = __webpack_require__(/*! react-router-dom */ "./node_modules/react-router-dom/dist/index.js");
var _reactQuery = __webpack_require__(/*! @tanstack/react-query */ "./node_modules/@tanstack/react-query/build/modern/index.cjs");
var _Config = _interopRequireDefault(__webpack_require__(/*! lib/Config */ "./client/src/lib/Config.js"));
var _api = __webpack_require__(/*! ../api */ "./client/src/containers/AdminShell/api.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const PAGE_SIZE = 100;
const PageNodes = ({
  url,
  queryKey,
  sectionPath,
  activeId
}) => {
  const {
    data,
    isLoading,
    error
  } = (0, _reactQuery.useQuery)({
    queryKey,
    queryFn: () => (0, _api.callApi)('GET', url)
  });
  if (isLoading) {
    return _react.default.createElement("p", null, "Loading");
  }
  if (error) {
    return _react.default.createElement("p", {
      role: "alert"
    }, error.message);
  }
  return _react.default.createElement("ul", {
    className: "page-tree__list"
  }, data.items.map(page => _react.default.createElement(PageNode, {
    key: page.ID,
    page: page,
    sectionPath: sectionPath,
    activeId: activeId
  })));
};
const PageNode = ({
  page,
  sectionPath,
  activeId
}) => {
  const [isOpen, setIsOpen] = (0, _react.useState)(false);
  const apiUrl = _Config.default.get('apiUrl');
  return _react.default.createElement("li", {
    className: `page-tree__node page-tree__node--${page.meta.status || 'unknown'}`
  }, page.meta.hasChildren && _react.default.createElement("button", {
    type: "button",
    "aria-expanded": isOpen,
    "aria-label": `${isOpen ? 'Collapse' : 'Expand'} ${page.Title}`,
    onClick: () => setIsOpen(!isOpen)
  }, isOpen ? '-' : '+'), _react.default.createElement(_reactRouterDom.Link, {
    to: `${sectionPath}/edit/${page.ID}`,
    "aria-current": String(page.ID) === String(activeId) ? 'page' : undefined
  }, page.Title), isOpen && _react.default.createElement(PageNodes, {
    url: `${apiUrl}/cms/pages/${page.ID}/children?limit=${PAGE_SIZE}`,
    queryKey: ['pagetree', 'children', page.ID],
    sectionPath: sectionPath,
    activeId: activeId
  }));
};
const PageTree = ({
  sectionPath,
  activeId
}) => _react.default.createElement("nav", {
  "aria-label": "Page tree",
  className: "page-tree"
}, _react.default.createElement(PageNodes, {
  url: `${_Config.default.get('apiUrl')}/cms/pages?filter[ParentID]=0&limit=${PAGE_SIZE}`,
  queryKey: ['pagetree', 'root'],
  sectionPath: sectionPath,
  activeId: activeId
}));
const nodeShape = {
  sectionPath: _propTypes.default.string.isRequired,
  activeId: _propTypes.default.string
};
PageNodes.propTypes = {
  ...nodeShape,
  url: _propTypes.default.string.isRequired,
  queryKey: _propTypes.default.array.isRequired
};
PageNode.propTypes = {
  ...nodeShape,
  page: _propTypes.default.shape({
    ID: _propTypes.default.number.isRequired,
    Title: _propTypes.default.string,
    meta: _propTypes.default.object.isRequired
  }).isRequired
};
PageTree.propTypes = nodeShape;
var _default = exports["default"] = PageTree;

/***/ }),

/***/ "./client/src/containers/AdminShell/RelationGrid/LinkExisting.js":
/*!***********************************************************************!*\
  !*** ./client/src/containers/AdminShell/RelationGrid/LinkExisting.js ***!
  \***********************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactQuery = __webpack_require__(/*! @tanstack/react-query */ "./node_modules/@tanstack/react-query/build/modern/index.cjs");
var _Config = _interopRequireDefault(__webpack_require__(/*! lib/Config */ "./client/src/lib/Config.js"));
var _api = __webpack_require__(/*! ../api */ "./client/src/containers/AdminShell/api.js");
var _ErrorList = _interopRequireDefault(__webpack_require__(/*! ../ErrorList */ "./client/src/containers/AdminShell/ErrorList.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const LinkExisting = ({
  relation,
  linkedIds,
  onLink
}) => {
  const inputId = (0, _react.useId)();
  const [term, setTerm] = (0, _react.useState)('');
  const [q, setQ] = (0, _react.useState)('');
  const resourceUrl = `${_Config.default.get('apiUrl')}/${relation.resource}`;
  const {
    data,
    error
  } = (0, _reactQuery.useQuery)({
    queryKey: ['link-search', resourceUrl, q],
    queryFn: () => (0, _api.callApi)('GET', `${resourceUrl}?${new URLSearchParams({
      q,
      limit: '20'
    })}`),
    enabled: q !== ''
  });
  const matches = (data && data.items || []).filter(item => !linkedIds.includes(item.ID));
  const firstColumn = relation.columns[0].name;
  const submit = event => {
    event.preventDefault();
    setQ(term);
  };
  return _react.default.createElement("div", {
    className: "relation-grid__link"
  }, _react.default.createElement("form", {
    role: "search",
    className: "relation-grid__search",
    onSubmit: submit
  }, _react.default.createElement("label", {
    htmlFor: inputId
  }, "Link existing", ' ', _react.default.createElement("input", {
    id: inputId,
    type: "search",
    value: term,
    onChange: event => setTerm(event.target.value)
  })), _react.default.createElement("button", {
    type: "submit",
    className: "btn btn-secondary"
  }, "Find")), error && _react.default.createElement(_ErrorList.default, {
    errors: error.errors && error.errors.length ? error.errors : [{
      code: 'error',
      value: error.message
    }]
  }), data && matches.length === 0 && _react.default.createElement("p", null, "No matches"), matches.length > 0 && _react.default.createElement("ul", {
    className: "relation-grid__matches"
  }, matches.map(item => _react.default.createElement("li", {
    key: item.ID
  }, _react.default.createElement("span", {
    id: `${inputId}-match-${item.ID}`
  }, item[firstColumn] === null || item[firstColumn] === undefined ? `Item ${item.ID}` : String(item[firstColumn])), ' ', _react.default.createElement("button", {
    type: "button",
    className: "btn btn-secondary",
    "aria-describedby": `${inputId}-match-${item.ID}`,
    onClick: () => onLink(item)
  }, "Link")))));
};
LinkExisting.propTypes = {
  relation: _propTypes.default.shape({
    resource: _propTypes.default.string.isRequired,
    columns: _propTypes.default.arrayOf(_propTypes.default.shape({
      name: _propTypes.default.string.isRequired
    })).isRequired
  }).isRequired,
  linkedIds: _propTypes.default.arrayOf(_propTypes.default.number).isRequired,
  onLink: _propTypes.default.func.isRequired
};
var _default = exports["default"] = LinkExisting;

/***/ }),

/***/ "./client/src/containers/AdminShell/RelationGrid/RelationDialog.js":
/*!*************************************************************************!*\
  !*** ./client/src/containers/AdminShell/RelationGrid/RelationDialog.js ***!
  \*************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]';
const RelationDialog = ({
  title,
  onClose,
  children
}) => {
  const headingId = (0, _react.useId)();
  const dialogRef = (0, _react.useRef)(null);
  (0, _react.useEffect)(() => {
    dialogRef.current.focus();
  }, []);
  const handleKeyDown = event => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== 'Tab') {
      return;
    }
    const focusable = dialogRef.current.querySelectorAll(FOCUSABLE);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === dialogRef.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };
  return _react.default.createElement("div", {
    className: "relation-grid__backdrop"
  }, _react.default.createElement("div", {
    ref: dialogRef,
    role: "dialog",
    "aria-modal": "true",
    "aria-labelledby": headingId,
    tabIndex: -1,
    className: "relation-grid__dialog",
    onKeyDown: handleKeyDown
  }, _react.default.createElement("div", {
    className: "relation-grid__dialog-header"
  }, _react.default.createElement("h2", {
    id: headingId,
    className: "relation-grid__dialog-title"
  }, title), _react.default.createElement("button", {
    type: "button",
    className: "btn btn-secondary",
    onClick: onClose
  }, "Close")), children));
};
RelationDialog.propTypes = {
  title: _propTypes.default.string.isRequired,
  onClose: _propTypes.default.func.isRequired,
  children: _propTypes.default.node
};
var _default = exports["default"] = RelationDialog;

/***/ }),

/***/ "./client/src/containers/AdminShell/RelationGrid/RelationForm.js":
/*!***********************************************************************!*\
  !*** ./client/src/containers/AdminShell/RelationGrid/RelationForm.js ***!
  \***********************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactQuery = __webpack_require__(/*! @tanstack/react-query */ "./node_modules/@tanstack/react-query/build/modern/index.cjs");
var _api = __webpack_require__(/*! ../api */ "./client/src/containers/AdminShell/api.js");
var _RhfAdapter = _interopRequireDefault(__webpack_require__(/*! ../RhfAdapter */ "./client/src/containers/AdminShell/RhfAdapter.js"));
var _SchemaForm = _interopRequireDefault(__webpack_require__(/*! ../SchemaForm */ "./client/src/containers/AdminShell/SchemaForm.js"));
var _ErrorList = _interopRequireDefault(__webpack_require__(/*! ../ErrorList */ "./client/src/containers/AdminShell/ErrorList.js"));
var _FormContext = __webpack_require__(/*! ../FormContext */ "./client/src/containers/AdminShell/FormContext.js");
var _schemaFields = __webpack_require__(/*! ../schemaFields */ "./client/src/containers/AdminShell/schemaFields.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const FormErrors = () => _react.default.createElement(_ErrorList.default, {
  errors: (0, _FormContext.useFormState)().errors
});
const FallbackSave = () => {
  const {
    submit,
    isSubmitting
  } = (0, _FormContext.useFormState)();
  return _react.default.createElement("button", {
    type: "button",
    className: "btn btn-primary",
    disabled: isSubmitting,
    onClick: () => submit()
  }, "Save");
};
const queryOptions = {
  gcTime: 0,
  structuralSharing: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false
};
const RelationForm = ({
  schemaUrl,
  recordUrl,
  createUrl,
  className,
  onSaved
}) => {
  const {
    data,
    error
  } = (0, _reactQuery.useQuery)({
    queryKey: ['relation-form', 'schema', schemaUrl],
    queryFn: () => (0, _api.callApi)('GET', schemaUrl),
    ...queryOptions
  });
  const {
    data: record,
    error: recordError
  } = (0, _reactQuery.useQuery)({
    queryKey: ['relation-form', 'record', recordUrl],
    queryFn: () => (0, _api.callApi)('GET', recordUrl),
    enabled: Boolean(recordUrl),
    ...queryOptions
  });
  const defaultValues = (0, _react.useMemo)(() => data ? (0, _schemaFields.buildDefaultValues)((0, _schemaFields.normaliseFields)(data.schema.fields, data.state && data.state.fields)) : {}, [data]);
  const submit = async ({
    values,
    dirtyNames
  }) => {
    if (recordUrl && dirtyNames.length === 0) {
      return {};
    }
    const changed = dirtyNames.reduce((result, name) => ({
      ...result,
      [name]: values[name]
    }), {});
    try {
      if (recordUrl) {
        const etag = record.meta && record.meta.etag;
        await (0, _api.callApi)('PATCH', recordUrl, changed, etag ? {
          'If-Match': etag
        } : {});
      } else {
        await (0, _api.callApi)('POST', createUrl, {
          ClassName: className,
          ...changed
        });
      }
    } catch (caught) {
      if (caught instanceof _api.ApiError) {
        return {
          errors: caught.errors
        };
      }
      throw caught;
    }
    onSaved();
    return {};
  };
  const failure = error || recordError;
  if (failure) {
    return _react.default.createElement("p", {
      role: "alert"
    }, failure.message);
  }
  if (!data || recordUrl && !record) {
    return _react.default.createElement("p", null, "Loading");
  }
  return _react.default.createElement(_RhfAdapter.default, {
    defaultValues: defaultValues,
    onSubmit: submit
  }, _react.default.createElement(_SchemaForm.default, {
    schema: data.schema,
    state: data.state
  }), _react.default.createElement(FormErrors, null), !(data.schema.actions && data.schema.actions.length) && _react.default.createElement(FallbackSave, null));
};
RelationForm.propTypes = {
  schemaUrl: _propTypes.default.string.isRequired,
  recordUrl: _propTypes.default.string,
  createUrl: _propTypes.default.string,
  className: _propTypes.default.string,
  onSaved: _propTypes.default.func.isRequired
};
var _default = exports["default"] = RelationForm;

/***/ }),

/***/ "./client/src/containers/AdminShell/RelationGrid/RelationGrid.js":
/*!***********************************************************************!*\
  !*** ./client/src/containers/AdminShell/RelationGrid/RelationGrid.js ***!
  \***********************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactQuery = __webpack_require__(/*! @tanstack/react-query */ "./node_modules/@tanstack/react-query/build/modern/index.cjs");
var _Config = _interopRequireDefault(__webpack_require__(/*! lib/Config */ "./client/src/lib/Config.js"));
var _api = __webpack_require__(/*! ../api */ "./client/src/containers/AdminShell/api.js");
var _ErrorList = _interopRequireDefault(__webpack_require__(/*! ../ErrorList */ "./client/src/containers/AdminShell/ErrorList.js"));
var _RelationDialog = _interopRequireDefault(__webpack_require__(/*! ./RelationDialog */ "./client/src/containers/AdminShell/RelationGrid/RelationDialog.js"));
var _FormEditScreen = _interopRequireDefault(__webpack_require__(/*! ../FormEditScreen */ "./client/src/containers/AdminShell/FormEditScreen.js"));
var _RelationForm = _interopRequireDefault(__webpack_require__(/*! ./RelationForm */ "./client/src/containers/AdminShell/RelationGrid/RelationForm.js"));
var _RowActions = _interopRequireDefault(__webpack_require__(/*! ./RowActions */ "./client/src/containers/AdminShell/RelationGrid/RowActions.js"));
var _LinkExisting = _interopRequireDefault(__webpack_require__(/*! ./LinkExisting */ "./client/src/containers/AdminShell/RelationGrid/LinkExisting.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const PAGE_SIZE = 20;
const ARIA_SORT = {
  asc: 'ascending',
  desc: 'descending'
};
const toErrors = error => error.errors && error.errors.length ? error.errors : [{
  code: 'error',
  value: error.message
}];
const getRowLabel = (item, relation) => {
  const value = item[relation.columns[0].name];
  return value === null || value === undefined || String(value) === '' ? `Item ${item.ID}` : String(value);
};
const RelationGrid = ({
  data
}) => {
  const {
    relation
  } = data;
  const queryClient = (0, _reactQuery.useQueryClient)();
  const searchId = `relation-grid-search-${relation.name}`;
  const typeId = (0, _react.useId)();
  const [sort, setSort] = (0, _react.useState)(null);
  const [offset, setOffset] = (0, _react.useState)(0);
  const [term, setTerm] = (0, _react.useState)('');
  const [q, setQ] = (0, _react.useState)('');
  const [selected, setSelected] = (0, _react.useState)([]);
  const [writeErrors, setWriteErrors] = (0, _react.useState)([]);
  const [dialog, setDialog] = (0, _react.useState)(null);
  const [typeName, setTypeName] = (0, _react.useState)('');
  const [movedFocus, setMovedFocus] = (0, _react.useState)(null);
  const moveButtons = (0, _react.useRef)({});
  const canAdd = relation.canCreate && !relation.readOnly;
  const typesQuery = (0, _reactQuery.useQuery)({
    queryKey: ['types', relation.list],
    queryFn: () => (0, _api.callApi)('GET', `${relation.list}/types`),
    enabled: Boolean(canAdd)
  });
  const params = new URLSearchParams({
    limit: String(PAGE_SIZE),
    offset: String(offset)
  });
  if (sort) {
    params.set('sort', sort.direction === 'desc' ? `-${sort.name}` : sort.name);
  }
  if (q) {
    params.set('q', q);
  }
  const listQuery = (0, _reactQuery.useQuery)({
    queryKey: ['list', relation.list, params.toString()],
    queryFn: () => (0, _api.callApi)('GET', `${relation.list}?${params.toString()}`)
  });
  const sortBy = name => {
    const direction = sort && sort.name === name && sort.direction === 'asc' ? 'desc' : 'asc';
    setSort({
      name,
      direction
    });
    setOffset(0);
  };
  const submitSearch = event => {
    event.preventDefault();
    setQ(term);
    setOffset(0);
  };
  const result = listQuery.data;
  const items = result && result.items || [];
  const types = typesQuery.data && typesQuery.data.items || [];
  const chosenType = types.find(type => type.className === typeName) || types[0];
  const removeVerb = {
    delete: 'Delete',
    unlink: 'Unlink'
  }[relation.remove];
  const hasSelection = !relation.readOnly && Boolean(removeVerb) && (relation.bulk || []).includes('remove');
  const canMove = !relation.readOnly && Boolean(relation.sort) && !sort && !q;
  const selectedItems = items.filter(item => selected.includes(item.ID));
  const allSelected = items.length > 0 && selectedItems.length === items.length;
  const refreshList = () => queryClient.invalidateQueries({
    queryKey: ['list', relation.list]
  });
  const write = async request => {
    setWriteErrors([]);
    try {
      await request();
    } catch (caught) {
      setWriteErrors(toErrors(caught));
      return false;
    }
    await refreshList();
    return true;
  };
  const removeRow = item => write(() => (0, _api.callApi)('DELETE', `${relation.list}/${item.ID}`));
  const linkRow = item => write(() => (0, _api.callApi)('PUT', `${relation.list}/${item.ID}`));
  const removeSelected = async () => {
    setWriteErrors([]);
    const results = await Promise.allSettled(selectedItems.map(item => (0, _api.callApi)('DELETE', `${relation.list}/${item.ID}`)));
    const failures = [];
    const removedIds = [];
    results.forEach((outcome, index) => {
      if (outcome.status === 'fulfilled') {
        removedIds.push(selectedItems[index].ID);
      } else {
        failures.push({
          code: 'error',
          value: `${getRowLabel(selectedItems[index], relation)}: ${toErrors(outcome.reason)[0].value}`
        });
      }
    });
    setSelected(current => current.filter(id => !removedIds.includes(id)));
    setWriteErrors(failures);
    await refreshList();
  };
  const toggleSelected = id => {
    setSelected(current => current.includes(id) ? current.filter(other => other !== id) : [...current, id]);
  };
  const toggleAll = () => setSelected(allSelected ? [] : items.map(item => item.ID));
  const moveRow = async (index, direction) => {
    const otherIndex = direction === 'up' ? index - 1 : index + 1;
    const position = at => offset + at + 1;
    const moved = items[index];
    const other = items[otherIndex];
    const ok = await write(() => (0, _api.callApi)('PATCH', relation.list, {
      items: [{
        ID: moved.ID,
        [relation.sort]: position(otherIndex)
      }, {
        ID: other.ID,
        [relation.sort]: position(index)
      }]
    }));
    if (ok) {
      setMovedFocus({
        id: moved.ID,
        direction
      });
    }
  };
  (0, _react.useEffect)(() => {
    if (!movedFocus) {
      return;
    }
    const preferred = moveButtons.current[`${movedFocus.id}-${movedFocus.direction}`];
    const fallback = moveButtons.current[`${movedFocus.id}-${movedFocus.direction === 'up' ? 'down' : 'up'}`];
    const target = preferred && !preferred.disabled ? preferred : fallback;
    if (target) {
      target.focus();
    }
    setMovedFocus(null);
  }, [movedFocus]);
  const openDialog = (event, details) => setDialog({
    ...details,
    trigger: event.currentTarget
  });
  const closeDialog = () => {
    dialog.trigger.focus();
    setDialog(null);
  };
  const saveDialog = () => {
    closeDialog();
    refreshList();
  };
  const apiUrl = _Config.default.get('apiUrl');
  const total = result && result.total || 0;
  const columnCount = relation.columns.length + 1 + (hasSelection ? 1 : 0);
  const error = listQuery.error;
  let errors = [];
  if (error) {
    errors = error.errors && error.errors.length ? error.errors : [{
      code: 'error',
      value: error.message
    }];
  }
  const hasNext = offset + PAGE_SIZE < total;
  return _react.default.createElement("div", {
    className: "relation-grid"
  }, _react.default.createElement("form", {
    className: "relation-grid__search",
    role: "search",
    onSubmit: submitSearch
  }, _react.default.createElement("label", {
    htmlFor: searchId
  }, "Search", ' ', _react.default.createElement("input", {
    id: searchId,
    type: "search",
    value: term,
    onChange: event => setTerm(event.target.value)
  })), _react.default.createElement("button", {
    type: "submit",
    className: "btn btn-secondary"
  }, "Search")), _react.default.createElement(_ErrorList.default, {
    errors: errors
  }), canAdd && chosenType && _react.default.createElement("div", {
    className: "relation-grid__add"
  }, types.length > 1 && _react.default.createElement("label", {
    htmlFor: typeId
  }, "Type", ' ', _react.default.createElement("select", {
    id: typeId,
    value: chosenType.className,
    onChange: event => setTypeName(event.target.value)
  }, types.map(type => _react.default.createElement("option", {
    key: type.className,
    value: type.className
  }, type.title)))), _react.default.createElement("button", {
    type: "button",
    className: "btn btn-primary",
    onClick: event => openDialog(event, {
      mode: 'new',
      type: chosenType
    })
  }, "Add")), !relation.readOnly && relation.canLink && _react.default.createElement(_LinkExisting.default, {
    relation: relation,
    linkedIds: items.map(item => item.ID),
    onLink: linkRow
  }), hasSelection && _react.default.createElement("div", {
    className: "relation-grid__bulk"
  }, _react.default.createElement("button", {
    type: "button",
    className: "btn btn-secondary",
    disabled: selectedItems.length === 0,
    onClick: removeSelected
  }, `${removeVerb} selected`)), _react.default.createElement(_ErrorList.default, {
    errors: writeErrors
  }), _react.default.createElement("table", {
    className: "relation-grid__table"
  }, _react.default.createElement("caption", null, relation.title), _react.default.createElement("thead", null, _react.default.createElement("tr", null, hasSelection && _react.default.createElement("th", {
    scope: "col"
  }, _react.default.createElement("input", {
    type: "checkbox",
    "aria-label": "Select all on this page",
    checked: allSelected,
    onChange: toggleAll
  })), relation.columns.map(column => {
    if (!column.sortable) {
      return _react.default.createElement("th", {
        key: column.name,
        scope: "col"
      }, column.title);
    }
    const active = sort && sort.name === column.name;
    return _react.default.createElement("th", {
      key: column.name,
      scope: "col",
      "aria-sort": active ? ARIA_SORT[sort.direction] : 'none'
    }, _react.default.createElement("button", {
      type: "button",
      className: "relation-grid__sort",
      onClick: () => sortBy(column.name)
    }, column.title));
  }), _react.default.createElement("th", {
    scope: "col"
  }))), _react.default.createElement("tbody", null, result && items.length === 0 && _react.default.createElement("tr", null, _react.default.createElement("td", {
    colSpan: columnCount
  }, "No items")), items.map((item, index) => _react.default.createElement("tr", {
    key: item.ID
  }, hasSelection && _react.default.createElement("td", null, _react.default.createElement("input", {
    type: "checkbox",
    "aria-label": getRowLabel(item, relation),
    checked: selected.includes(item.ID),
    onChange: () => toggleSelected(item.ID)
  })), relation.columns.map(column => _react.default.createElement("td", {
    key: column.name
  }, item[column.name] === null || item[column.name] === undefined ? '' : String(item[column.name]))), _react.default.createElement("td", null, !relation.readOnly && _react.default.createElement(_RowActions.default, {
    removeVerb: removeVerb,
    onEdit: event => openDialog(event, {
      mode: 'edit',
      item
    }),
    onRemove: () => removeRow(item),
    move: canMove ? {
      isFirst: index === 0,
      isLast: index === items.length - 1,
      onMove: direction => moveRow(index, direction),
      register: (direction, node) => {
        moveButtons.current[`${item.ID}-${direction}`] = node;
      }
    } : null
  })))))), _react.default.createElement("div", {
    className: "relation-grid__paging"
  }, items.length > 0 && _react.default.createElement("span", null, `Showing ${offset + 1} to ${offset + items.length} of ${total}`), _react.default.createElement("button", {
    type: "button",
    className: "btn btn-secondary",
    disabled: offset === 0,
    onClick: () => setOffset(Math.max(0, offset - PAGE_SIZE))
  }, "Previous"), _react.default.createElement("button", {
    type: "button",
    className: "btn btn-secondary",
    disabled: !hasNext,
    onClick: () => setOffset(offset + PAGE_SIZE)
  }, "Next")), dialog && dialog.mode === 'edit' && _react.default.createElement(_RelationDialog.default, {
    title: `Edit ${getRowLabel(dialog.item, relation)}`,
    onClose: closeDialog
  }, _react.default.createElement(_FormEditScreen.default, {
    recordUrl: `${apiUrl}/${relation.resource}/${dialog.item.ID}`,
    onSaved: saveDialog
  })), dialog && dialog.mode === 'new' && _react.default.createElement(_RelationDialog.default, {
    title: `Add ${dialog.type.title}`,
    onClose: closeDialog
  }, _react.default.createElement(_RelationForm.default, {
    schemaUrl: `${apiUrl}/${relation.resource}/new/schema?${new URLSearchParams({
      'context[class]': dialog.type.className
    })}`,
    createUrl: relation.list,
    className: dialog.type.className,
    onSaved: saveDialog
  })));
};
RelationGrid.propTypes = {
  data: _propTypes.default.shape({
    relation: _propTypes.default.shape({
      name: _propTypes.default.string.isRequired,
      title: _propTypes.default.string.isRequired,
      list: _propTypes.default.string.isRequired,
      columns: _propTypes.default.arrayOf(_propTypes.default.shape({
        name: _propTypes.default.string.isRequired,
        title: _propTypes.default.string.isRequired,
        sortable: _propTypes.default.bool
      })).isRequired,
      resource: _propTypes.default.string,
      sort: _propTypes.default.string,
      canCreate: _propTypes.default.bool,
      canLink: _propTypes.default.bool,
      remove: _propTypes.default.string,
      readOnly: _propTypes.default.bool,
      bulk: _propTypes.default.arrayOf(_propTypes.default.string)
    }).isRequired
  }).isRequired
};
var _default = exports["default"] = RelationGrid;

/***/ }),

/***/ "./client/src/containers/AdminShell/RelationGrid/RowActions.js":
/*!*********************************************************************!*\
  !*** ./client/src/containers/AdminShell/RelationGrid/RowActions.js ***!
  \*********************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const RowActions = ({
  removeVerb,
  onEdit,
  onRemove,
  move
}) => {
  const [isConfirming, setIsConfirming] = (0, _react.useState)(false);
  const removeRef = (0, _react.useRef)(null);
  const cancelRef = (0, _react.useRef)(null);
  const pendingFocus = (0, _react.useRef)(null);
  (0, _react.useEffect)(() => {
    const wanted = pendingFocus.current;
    pendingFocus.current = null;
    const target = wanted === 'cancel' ? cancelRef.current : removeRef.current;
    if (wanted && target) {
      target.focus();
    }
  }, [isConfirming]);
  const ask = () => {
    pendingFocus.current = 'cancel';
    setIsConfirming(true);
  };
  const cancel = () => {
    pendingFocus.current = 'remove';
    setIsConfirming(false);
  };
  const confirm = () => {
    setIsConfirming(false);
    onRemove();
  };
  const verb = removeVerb ? removeVerb.toLowerCase() : '';
  return _react.default.createElement(_react.default.Fragment, null, _react.default.createElement("button", {
    type: "button",
    className: "btn btn-secondary",
    onClick: onEdit
  }, "Edit"), removeVerb && !isConfirming && _react.default.createElement("button", {
    ref: removeRef,
    type: "button",
    className: "btn btn-secondary",
    onClick: ask
  }, removeVerb), removeVerb && isConfirming && _react.default.createElement(_react.default.Fragment, null, _react.default.createElement("button", {
    type: "button",
    className: "btn btn-danger",
    onClick: confirm
  }, `Confirm ${verb}`), _react.default.createElement("button", {
    ref: cancelRef,
    type: "button",
    className: "btn btn-secondary",
    onClick: cancel
  }, "Cancel")), move && ['up', 'down'].map(direction => _react.default.createElement("button", {
    key: direction,
    ref: node => move.register(direction, node),
    type: "button",
    className: "btn btn-secondary",
    disabled: direction === 'up' ? move.isFirst : move.isLast,
    onClick: () => move.onMove(direction)
  }, direction === 'up' ? 'Move up' : 'Move down')));
};
RowActions.propTypes = {
  removeVerb: _propTypes.default.string,
  onEdit: _propTypes.default.func.isRequired,
  onRemove: _propTypes.default.func.isRequired,
  move: _propTypes.default.shape({
    isFirst: _propTypes.default.bool.isRequired,
    isLast: _propTypes.default.bool.isRequired,
    onMove: _propTypes.default.func.isRequired,
    register: _propTypes.default.func.isRequired
  })
};
var _default = exports["default"] = RowActions;

/***/ }),

/***/ "./client/src/containers/AdminShell/RelationRows.js":
/*!**********************************************************!*\
  !*** ./client/src/containers/AdminShell/RelationRows.js ***!
  \**********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactQuery = __webpack_require__(/*! @tanstack/react-query */ "./node_modules/@tanstack/react-query/build/modern/index.cjs");
var _api = __webpack_require__(/*! ./api */ "./client/src/containers/AdminShell/api.js");
var _ErrorList = _interopRequireDefault(__webpack_require__(/*! ./ErrorList */ "./client/src/containers/AdminShell/ErrorList.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const shortName = className => className.split('\\').pop();
let nextKey = 0;
const createKey = () => {
  nextKey += 1;
  return `row-${nextKey}`;
};
const RelationRows = ({
  listUrl
}) => {
  const queryClient = (0, _reactQuery.useQueryClient)();
  const listQuery = (0, _reactQuery.useQuery)({
    queryKey: ['relation-rows', listUrl],
    queryFn: () => (0, _api.callApi)('GET', listUrl)
  });
  const typesQuery = (0, _reactQuery.useQuery)({
    queryKey: ['relation-rows-types', listUrl],
    queryFn: () => (0, _api.callApi)('GET', `${listUrl}/types`)
  });
  const [rows, setRows] = (0, _react.useState)(null);
  const [removed, setRemoved] = (0, _react.useState)([]);
  const [newType, setNewType] = (0, _react.useState)('');
  const [errors, setErrors] = (0, _react.useState)([]);
  const types = typesQuery.data && typesQuery.data.items || [];
  (0, _react.useEffect)(() => {
    if (listQuery.data) {
      setRows(listQuery.data.items.map(item => ({
        key: createKey(),
        ID: item.ID,
        className: item.meta.className,
        original: item.Title,
        Title: item.Title
      })));
      setRemoved([]);
    }
  }, [listQuery.data]);
  if (!rows) {
    return null;
  }
  const titleOf = className => {
    const type = types.find(candidate => candidate.className === className);
    return type ? type.title : shortName(className);
  };
  const updateRow = (key, changes) => {
    setRows(rows.map(row => row.key === key ? {
      ...row,
      ...changes
    } : row));
  };
  const moveRow = (index, step) => {
    const target = index + step;
    if (target < 0 || target >= rows.length) {
      return;
    }
    const moved = [...rows];
    [moved[index], moved[target]] = [moved[target], moved[index]];
    setRows(moved);
  };
  const removeRow = index => {
    const [gone] = rows.slice(index, index + 1);
    if (gone.ID) {
      setRemoved([...removed, gone.ID]);
    }
    setRows(rows.filter(row => row !== gone));
  };
  const addRow = () => {
    const className = newType || types[0] && types[0].className;
    if (!className) {
      return;
    }
    setRows([...rows, {
      key: createKey(),
      className,
      Title: ''
    }]);
  };
  const saveRows = async () => {
    const items = rows.map((row, index) => {
      if (!row.ID) {
        return {
          ClassName: row.className,
          ...(row.Title ? {
            Title: row.Title
          } : {}),
          Sort: index + 1
        };
      }
      return {
        ID: row.ID,
        ...(row.Title !== row.original ? {
          Title: row.Title
        } : {}),
        Sort: index + 1
      };
    });
    setErrors([]);
    try {
      if (items.length > 0) {
        await (0, _api.callApi)('PATCH', listUrl, {
          items
        });
      }
      await Promise.all(removed.map(id => (0, _api.callApi)('DELETE', `${listUrl}/${id}`)));
      await queryClient.invalidateQueries({
        queryKey: ['relation-rows', listUrl]
      });
    } catch (error) {
      setErrors(error.errors && error.errors.length ? error.errors : [{
        code: 'error',
        value: error.message
      }]);
    }
  };
  const generalErrors = errors.filter(error => typeof error.index !== 'number');
  return _react.default.createElement("div", {
    className: "relation-rows"
  }, _react.default.createElement(_ErrorList.default, {
    errors: generalErrors
  }), _react.default.createElement("ol", {
    className: "list-unstyled"
  }, rows.map((row, index) => _react.default.createElement("li", {
    key: row.key,
    role: "group",
    "aria-label": `Row ${index + 1}`
  }, _react.default.createElement("span", null, titleOf(row.className)), ' ', _react.default.createElement("input", {
    type: "text",
    "aria-label": "Title",
    value: row.Title || '',
    onChange: event => updateRow(row.key, {
      Title: event.target.value
    })
  }), ' ', _react.default.createElement("button", {
    type: "button",
    onClick: () => moveRow(index, -1)
  }, "Move up"), _react.default.createElement("button", {
    type: "button",
    onClick: () => moveRow(index, 1)
  }, "Move down"), _react.default.createElement("button", {
    type: "button",
    onClick: () => removeRow(index)
  }, "Remove"), _react.default.createElement(_ErrorList.default, {
    errors: errors.filter(error => error.index === index)
  })))), _react.default.createElement("select", {
    "aria-label": "Row type",
    value: newType || (types[0] ? types[0].className : ''),
    onChange: event => setNewType(event.target.value)
  }, types.map(type => _react.default.createElement("option", {
    key: type.className,
    value: type.className
  }, type.title))), _react.default.createElement("button", {
    type: "button",
    onClick: addRow
  }, "Add"), _react.default.createElement("button", {
    type: "button",
    onClick: saveRows
  }, "Save rows"));
};
RelationRows.propTypes = {
  listUrl: _propTypes.default.string.isRequired
};
var _default = exports["default"] = RelationRows;

/***/ }),

/***/ "./client/src/containers/AdminShell/ReportScreen.js":
/*!**********************************************************!*\
  !*** ./client/src/containers/AdminShell/ReportScreen.js ***!
  \**********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactRouterDom = __webpack_require__(/*! react-router-dom */ "./node_modules/react-router-dom/dist/index.js");
var _reactQuery = __webpack_require__(/*! @tanstack/react-query */ "./node_modules/@tanstack/react-query/build/modern/index.cjs");
var _Config = _interopRequireDefault(__webpack_require__(/*! lib/Config */ "./client/src/lib/Config.js"));
var _api = __webpack_require__(/*! ./api */ "./client/src/containers/AdminShell/api.js");
var _schemaFields = __webpack_require__(/*! ./schemaFields */ "./client/src/containers/AdminShell/schemaFields.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const getReportUrl = name => `${_Config.default.get('apiUrl')}/reports/reports/${name}`;
const buildFilterQuery = filters => Object.keys(filters).filter(key => filters[key] !== '').map(key => `&filters[${encodeURIComponent(key)}]=${encodeURIComponent(filters[key])}`).join('');
const exportReport = async (name, filters) => {
  const response = await fetch(`${getReportUrl(name)}:export`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      'X-SecurityID': _Config.default.get('SecurityID')
    },
    body: JSON.stringify({
      filters
    })
  });
  if (!response.ok) {
    throw new Error(`The export answered ${response.status}`);
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(await response.blob());
  link.download = `${name}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
};
const ReportList = ({
  sectionPath
}) => {
  const {
    data,
    isLoading,
    error
  } = (0, _reactQuery.useQuery)({
    queryKey: ['reports'],
    queryFn: () => (0, _api.callApi)('GET', `${_Config.default.get('apiUrl')}/reports/reports`)
  });
  if (isLoading) {
    return _react.default.createElement("p", null, "Loading");
  }
  if (error) {
    return _react.default.createElement("p", {
      role: "alert"
    }, error.message);
  }
  return _react.default.createElement("ul", {
    className: "report-list"
  }, data.items.map(report => _react.default.createElement("li", {
    key: report.name
  }, _react.default.createElement(_reactRouterDom.Link, {
    to: `${sectionPath}/${report.name}`
  }, report.title), report.description && _react.default.createElement("span", null, ` - ${report.description}`))));
};
const ReportView = ({
  name,
  sectionPath
}) => {
  const [searchParams, setSearchParams] = (0, _reactRouterDom.useSearchParams)();
  const [draft, setDraft] = (0, _react.useState)({});
  const [exportError, setExportError] = (0, _react.useState)('');
  const applied = {};
  searchParams.forEach((value, key) => {
    applied[key] = value;
  });
  const report = (0, _reactQuery.useQuery)({
    queryKey: ['report', name],
    queryFn: () => (0, _api.callApi)('GET', getReportUrl(name))
  });
  const rows = (0, _reactQuery.useQuery)({
    queryKey: ['report-rows', name, applied],
    queryFn: () => (0, _api.callApi)('GET', `${getReportUrl(name)}/rows?limit=100${buildFilterQuery(applied)}`)
  });
  if (report.isLoading) {
    return _react.default.createElement("p", null, "Loading");
  }
  if (report.error || rows.error) {
    return _react.default.createElement("p", {
      role: "alert"
    }, (report.error || rows.error).message);
  }
  const fields = report.data.filterSchema ? (0, _schemaFields.flattenLeaves)(report.data.filterSchema.schema.fields) : [];
  const stateFields = report.data.filterSchema ? report.data.filterSchema.state.fields : [];
  const getOptions = field => (stateFields.find(entry => entry.id === field.id) || {}).source || [];
  const submit = event => {
    event.preventDefault();
    setSearchParams(draft);
  };
  return _react.default.createElement("div", {
    className: "report-screen"
  }, _react.default.createElement("p", null, _react.default.createElement(_reactRouterDom.Link, {
    to: sectionPath
  }, "All reports")), _react.default.createElement("h2", null, report.data.title), fields.length > 0 && _react.default.createElement("form", {
    onSubmit: submit
  }, fields.map(field => _react.default.createElement("label", {
    key: field.name
  }, field.title, _react.default.createElement("select", {
    value: draft[field.name] ?? applied[field.name] ?? '',
    onChange: event => setDraft({
      ...applied,
      ...draft,
      [field.name]: event.target.value
    })
  }, getOptions(field).map(option => _react.default.createElement("option", {
    key: option.value,
    value: option.value
  }, option.title))))), _react.default.createElement("button", {
    type: "submit"
  }, "Apply filters")), _react.default.createElement("button", {
    type: "button",
    onClick: () => exportReport(name, applied).catch(error => setExportError(error.message))
  }, "Export"), exportError && _react.default.createElement("p", {
    role: "alert"
  }, exportError), rows.isLoading ? _react.default.createElement("p", null, "Loading") : _react.default.createElement("table", null, _react.default.createElement("thead", null, _react.default.createElement("tr", null, report.data.columns.map(column => _react.default.createElement("th", {
    key: column.name
  }, column.title)))), _react.default.createElement("tbody", null, rows.data.items.map((item, index) => _react.default.createElement("tr", {
    key: item.ID || index
  }, report.data.columns.map(column => _react.default.createElement("td", {
    key: column.name
  }, String(item[column.name] ?? ''))))))), rows.data && _react.default.createElement("p", null, `${rows.data.total} rows`));
};
const ReportScreen = ({
  sectionPath,
  view
}) => view ? _react.default.createElement(ReportView, {
  name: view,
  sectionPath: sectionPath
}) : _react.default.createElement(ReportList, {
  sectionPath: sectionPath
});
ReportList.propTypes = {
  sectionPath: _propTypes.default.string.isRequired
};
ReportView.propTypes = {
  name: _propTypes.default.string.isRequired,
  sectionPath: _propTypes.default.string.isRequired
};
ReportScreen.propTypes = {
  sectionPath: _propTypes.default.string.isRequired,
  view: _propTypes.default.string
};
var _default = exports["default"] = ReportScreen;

/***/ }),

/***/ "./client/src/containers/AdminShell/RhfAdapter.js":
/*!********************************************************!*\
  !*** ./client/src/containers/AdminShell/RhfAdapter.js ***!
  \********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactHookForm = __webpack_require__(/*! react-hook-form */ "./node_modules/react-hook-form/dist/index.cjs.js");
var _FormContext = __webpack_require__(/*! ./FormContext */ "./client/src/containers/AdminShell/FormContext.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const encodeName = name => name.replace(/\./g, '__dot__').replace(/\[/g, '__lb__').replace(/\]/g, '__rb__');
const decodeName = name => name.replace(/__dot__/g, '.').replace(/__lb__/g, '[').replace(/__rb__/g, ']');
const mapKeys = (values, mapName) => Object.keys(values || {}).reduce((result, key) => ({
  ...result,
  [mapName(key)]: values[key]
}), {});
const InternalContext = (0, _react.createContext)(null);
const useInternal = () => (0, _react.useContext)(InternalContext);
const useRhfField = name => {
  const {
    methods,
    mountedNames
  } = useInternal();
  const encoded = encodeName(name);
  const {
    field,
    fieldState
  } = (0, _reactHookForm.useController)({
    name: encoded,
    control: methods.control
  });
  (0, _react.useEffect)(() => {
    mountedNames.current.add(name);
  }, [name, mountedNames]);
  return {
    value: field.value,
    onChange: value => {
      methods.clearErrors(encoded);
      field.onChange(value);
    },
    onBlur: field.onBlur,
    error: fieldState.error ? fieldState.error.message : null,
    isDirty: fieldState.isDirty
  };
};
const useRhfFieldValue = name => (0, _reactHookForm.useWatch)({
  name: encodeName(name),
  control: useInternal().methods.control
});
const useRhfFormValues = () => {
  const {
    methods
  } = useInternal();
  return mapKeys((0, _reactHookForm.useWatch)({
    control: methods.control
  }), decodeName);
};
const useRhfFormState = () => {
  const {
    isDirty,
    dirtyNames,
    isSubmitting,
    formErrors,
    submit,
    reset
  } = useInternal();
  return {
    isDirty,
    dirtyNames,
    isSubmitting,
    errors: formErrors,
    submit,
    reset
  };
};
const adapter = {
  useField: useRhfField,
  useFieldValue: useRhfFieldValue,
  useFormState: useRhfFormState,
  useFormValues: useRhfFormValues
};
const RhfAdapter = ({
  defaultValues,
  onSubmit,
  children
}) => {
  const methods = (0, _reactHookForm.useForm)({
    defaultValues: mapKeys(defaultValues, encodeName)
  });
  const [formErrors, setFormErrors] = (0, _react.useState)([]);
  const [isSubmitting, setIsSubmitting] = (0, _react.useState)(false);
  const mountedNames = (0, _react.useRef)(new Set());
  const previousDefaults = (0, _react.useRef)(defaultValues);
  const {
    isDirty,
    dirtyFields
  } = methods.formState;
  const dirtyNames = Object.keys(dirtyFields).map(decodeName);
  (0, _react.useEffect)(() => {
    if (previousDefaults.current === defaultValues) {
      return;
    }
    previousDefaults.current = defaultValues;
    methods.reset(mapKeys(defaultValues, encodeName));
    setFormErrors([]);
  }, [defaultValues]);
  const reset = values => {
    methods.reset(mapKeys(values, encodeName));
    setFormErrors([]);
  };
  const submit = async () => {
    setFormErrors([]);
    methods.clearErrors();
    setIsSubmitting(true);
    try {
      const values = mapKeys(methods.getValues(), decodeName);
      const names = Object.keys(methods.formState.dirtyFields).map(decodeName);
      const result = await onSubmit({
        values,
        dirtyNames: names
      });
      const errors = result && result.errors || [];
      if (result && result.resetValues) {
        methods.reset(mapKeys(result.resetValues, encodeName));
      }
      const unmatched = errors.filter(error => {
        const isKnown = error.field && (mountedNames.current.has(error.field) || Object.keys(defaultValues || {}).includes(error.field));
        if (isKnown) {
          methods.setError(encodeName(error.field), {
            type: 'server',
            message: error.value
          });
        }
        return !isKnown;
      });
      setFormErrors(unmatched);
    } finally {
      setIsSubmitting(false);
    }
  };
  const internal = {
    methods,
    mountedNames,
    isDirty,
    dirtyNames,
    isSubmitting,
    formErrors,
    submit,
    reset
  };
  return _react.default.createElement(InternalContext.Provider, {
    value: internal
  }, _react.default.createElement(_FormContext.FormContextProvider, {
    adapter: adapter
  }, children));
};
RhfAdapter.propTypes = {
  defaultValues: _propTypes.default.object,
  onSubmit: _propTypes.default.func.isRequired,
  children: _propTypes.default.node
};
var _default = exports["default"] = RhfAdapter;

/***/ }),

/***/ "./client/src/containers/AdminShell/SchemaForm.js":
/*!********************************************************!*\
  !*** ./client/src/containers/AdminShell/SchemaForm.js ***!
  \********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _Injector = _interopRequireDefault(__webpack_require__(/*! lib/Injector */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/Injector.js"));
var _FormContext = __webpack_require__(/*! ./FormContext */ "./client/src/containers/AdminShell/FormContext.js");
var _schemaFields = __webpack_require__(/*! ./schemaFields */ "./client/src/containers/AdminShell/schemaFields.js");
var _UnsupportedField = _interopRequireDefault(__webpack_require__(/*! ./fields/UnsupportedField */ "./client/src/containers/AdminShell/fields/UnsupportedField.js"));
var _ComponentBoundary = _interopRequireDefault(__webpack_require__(/*! ./ComponentBoundary */ "./client/src/containers/AdminShell/ComponentBoundary.js"));
var _moduleLoader = __webpack_require__(/*! ./moduleLoader */ "./client/src/containers/AdminShell/moduleLoader.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const escapeHtml = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const COMPONENT_BY_SCHEMA_TYPE = {
  Integer: 'NumberField',
  Decimal: 'NumberField',
  String: 'TextField',
  Text: 'TextField',
  Date: 'DateField',
  Time: 'TimeField',
  Datetime: 'DatetimeField',
  Hidden: 'HiddenField',
  SingleSelect: 'SingleSelectField',
  Custom: 'GridField',
  Boolean: 'CheckboxField',
  MultiSelect: 'CheckboxSetField'
};
const getComponentName = field => field.component || COMPONENT_BY_SCHEMA_TYPE[field.schemaType];
const componentCache = {};
const getInjectedComponent = componentName => {
  if (!componentName || (0, _schemaFields.isStoreComponent)(componentName)) {
    return _UnsupportedField.default;
  }
  if (!componentCache[componentName]) {
    try {
      componentCache[componentName] = _Injector.default.component.get(componentName);
    } catch (error) {
      componentCache[componentName] = _UnsupportedField.default;
    }
  }
  return componentCache[componentName];
};
const normaliseAttributes = attributes => {
  if (!attributes || typeof attributes.style !== 'string') {
    return attributes;
  }
  const style = attributes.style.split(';').filter(rule => rule.includes(':')).reduce((result, rule) => {
    const [property, ...rest] = rule.split(':');
    const key = property.trim().replace(/-([a-z])/g, (match, letter) => letter.toUpperCase());
    return {
      ...result,
      [key]: rest.join(':').trim()
    };
  }, {});
  return {
    ...attributes,
    style
  };
};
const LeafField = ({
  field,
  getFieldComponent
}) => {
  const {
    value,
    onChange,
    onBlur,
    error
  } = (0, _FormContext.useField)(field.name);
  const props = {
    ...field,
    attributes: normaliseAttributes(field.attributes),
    value,
    onBlur,
    message: error ? {
      type: 'error',
      value: escapeHtml(error)
    } : null,
    onChange: (event, payload) => onChange(payload ? payload.value : event)
  };
  if (field.componentFile) {
    const FileComponent = (0, _moduleLoader.lazyComponent)(field.componentFile);
    return _react.default.createElement(_ComponentBoundary.default, {
      url: field.componentFile,
      fallback: _react.default.createElement(_UnsupportedField.default, props)
    }, _react.default.createElement(_react.Suspense, {
      fallback: "Loading..."
    }, _react.default.createElement(FileComponent, props)));
  }
  const Component = getFieldComponent(getComponentName(field), field);
  return _react.default.createElement(Component, props);
};
const Tabs = ({
  tabs,
  renderChildren
}) => {
  const [active, setActive] = (0, _react.useState)(0);
  const current = tabs[active] || tabs[0];
  return _react.default.createElement("div", {
    className: "shell-tabs"
  }, _react.default.createElement("div", {
    role: "tablist",
    className: "nav nav-tabs"
  }, tabs.map((tab, index) => _react.default.createElement("button", {
    key: tab.id || tab.name,
    type: "button",
    role: "tab",
    "aria-selected": index === active,
    className: `nav-link${index === active ? ' active' : ''}`,
    onClick: () => setActive(index)
  }, tab.title || tab.name))), _react.default.createElement("div", {
    role: "tabpanel"
  }, current ? renderChildren(current.children || []) : null));
};
const SchemaForm = ({
  schema,
  state,
  getFieldComponent
}) => {
  const {
    submit
  } = (0, _FormContext.useFormState)();
  const lookup = getFieldComponent || getInjectedComponent;
  const fields = (0, _schemaFields.normaliseFields)(schema.fields, state && state.fields);
  const schemas = (0, _schemaFields.flattenLeaves)(fields).reduce((map, field) => ({
    ...map,
    [field.name]: field
  }), {});
  const renderFields = list => list.map(field => {
    if (field.data && field.data.layout) {
      return null;
    }
    if (field.component === 'Tabs') {
      return _react.default.createElement(Tabs, {
        key: field.id || field.name,
        tabs: field.children || [],
        renderChildren: renderFields
      });
    }
    if ((0, _schemaFields.isStructural)(field)) {
      return _react.default.createElement("div", {
        key: field.id || field.name,
        className: "form__fieldgroup"
      }, renderFields(field.children));
    }
    if (getComponentName(field) === 'HiddenField') {
      return null;
    }
    return _react.default.createElement(LeafField, {
      key: field.id || field.name,
      field: field,
      getFieldComponent: lookup
    });
  });
  return _react.default.createElement(_FormContext.FieldSchemaContext.Provider, {
    value: schemas
  }, _react.default.createElement("div", {
    className: "form__fieldgroup-wrapper"
  }, renderFields(fields)), (schema.actions || []).map(action => _react.default.createElement("button", {
    key: action.name,
    type: "button",
    className: "btn btn-primary",
    onClick: () => submit()
  }, action.title)));
};
SchemaForm.propTypes = {
  schema: _propTypes.default.shape({
    fields: _propTypes.default.array,
    actions: _propTypes.default.array
  }).isRequired,
  state: _propTypes.default.shape({
    fields: _propTypes.default.array
  }),
  getFieldComponent: _propTypes.default.func
};
var _default = exports["default"] = SchemaForm;

/***/ }),

/***/ "./client/src/containers/AdminShell/Slot.js":
/*!**************************************************!*\
  !*** ./client/src/containers/AdminShell/Slot.js ***!
  \**************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _ComponentBoundary = _interopRequireDefault(__webpack_require__(/*! ./ComponentBoundary */ "./client/src/containers/AdminShell/ComponentBoundary.js"));
var _moduleLoader = __webpack_require__(/*! ./moduleLoader */ "./client/src/containers/AdminShell/moduleLoader.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const Slot = ({
  urls,
  slotProps
}) => _react.default.createElement(_react.default.Fragment, null, urls.map(url => {
  const Component = (0, _moduleLoader.lazyComponent)(url);
  return _react.default.createElement(_ComponentBoundary.default, {
    key: url,
    url: url,
    fallback: null
  }, _react.default.createElement(_react.Suspense, {
    fallback: null
  }, _react.default.createElement(Component, slotProps)));
}));
Slot.propTypes = {
  urls: _propTypes.default.arrayOf(_propTypes.default.string).isRequired,
  slotProps: _propTypes.default.object.isRequired
};
var _default = exports["default"] = Slot;

/***/ }),

/***/ "./client/src/containers/AdminShell/api.js":
/*!*************************************************!*\
  !*** ./client/src/containers/AdminShell/api.js ***!
  \*************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.callApi = exports.ApiError = void 0;
var _Config = _interopRequireDefault(__webpack_require__(/*! lib/Config */ "./client/src/lib/Config.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
class ApiError extends Error {
  constructor(status, errors) {
    super(errors.length ? errors[0].value : `The API answered ${status}`);
    this.status = status;
    this.errors = errors;
  }
}
exports.ApiError = ApiError;
const callApi = async (method, url, body, headers = {}) => {
  const options = {
    method,
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      ...headers
    }
  };
  if (method !== 'GET') {
    options.headers['X-SecurityID'] = _Config.default.get('SecurityID');
  }
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  const response = await fetch(url, options);
  if (response.status === 204) {
    return null;
  }
  const json = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, json && json.errors || []);
  }
  return json;
};
exports.callApi = callApi;

/***/ }),

/***/ "./client/src/containers/AdminShell/extensions.js":
/*!********************************************************!*\
  !*** ./client/src/containers/AdminShell/extensions.js ***!
  \********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.useExtensions = exports.loadExtensions = exports.applyExtensions = void 0;
var _react = __webpack_require__(/*! react */ "./node_modules/react/index.js");
var _moduleLoader = __webpack_require__(/*! ./moduleLoader */ "./client/src/containers/AdminShell/moduleLoader.js");
const loadExtensions = (urls, importer) => Promise.all(urls.map(url => (0, _moduleLoader.loadModule)(url, importer).then(module => module.default)));
exports.loadExtensions = loadExtensions;
const applyExtensions = (extensions, method, value, ...args) => extensions.reduce((result, extension) => {
  if (typeof extension[method] !== 'function') {
    return result;
  }
  try {
    return extension[method](result, ...args);
  } catch (error) {
    console.error(`Extension method ${method} threw and was skipped`, error);
    return result;
  }
}, value);
exports.applyExtensions = applyExtensions;
const useExtensions = urls => {
  const key = urls ? urls.join('|') : null;
  const [loaded, setLoaded] = (0, _react.useState)({
    key: null,
    extensions: []
  });
  (0, _react.useEffect)(() => {
    if (key === null) {
      return;
    }
    let isCurrent = true;
    loadExtensions(urls).catch(error => {
      console.error('An extension failed to load', error);
      return [];
    }).then(extensions => isCurrent && setLoaded({
      key,
      extensions
    }));
    return () => {
      isCurrent = false;
    };
  }, [key]);
  return loaded.key === key && key !== null ? loaded.extensions : null;
};
exports.useExtensions = useExtensions;

/***/ }),

/***/ "./client/src/containers/AdminShell/fields/SearchPicker.js":
/*!*****************************************************************!*\
  !*** ./client/src/containers/AdminShell/fields/SearchPicker.js ***!
  \*****************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _FieldHolder = _interopRequireDefault(__webpack_require__(/*! components/FieldHolder/FieldHolder */ "./client/src/components/FieldHolder/FieldHolder.js"));
var _api = __webpack_require__(/*! ../api */ "./client/src/containers/AdminShell/api.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const buildSearchUrl = (picker, text) => {
  const params = new URLSearchParams({
    q: text,
    limit: '20'
  });
  Object.entries(picker.context || {}).forEach(([key, contextValue]) => {
    params.set(`context[${key}]`, contextValue);
  });
  return `${picker.list}?${params.toString()}`;
};
const SearchPicker = ({
  id,
  value,
  onChange,
  readOnly,
  disabled,
  data
}) => {
  const picker = data && data.picker || {};
  const isMultiple = Boolean(picker.multiple);
  const selectedIds = (isMultiple ? value || [] : [value]).filter(entry => Number(entry) > 0).map(Number);
  const [titles, setTitles] = (0, _react.useState)((picker.selected || []).reduce((map, record) => ({
    ...map,
    [record.ID]: record.Title
  }), {}));
  const [text, setText] = (0, _react.useState)('');
  const [results, setResults] = (0, _react.useState)([]);
  (0, _react.useEffect)(() => {
    if (!text) {
      setResults([]);
      return undefined;
    }
    const timer = setTimeout(() => {
      (0, _api.callApi)('GET', buildSearchUrl(picker, text)).then(body => setResults(body.items || []));
    }, 300);
    return () => clearTimeout(timer);
  }, [text]);
  const update = ids => onChange(null, {
    id,
    value: isMultiple ? ids : ids[0] || 0
  });
  const add = record => {
    setTitles({
      ...titles,
      [record.ID]: record.Title
    });
    update(isMultiple ? [...selectedIds, Number(record.ID)] : [Number(record.ID)]);
    setText('');
  };
  const create = async () => {
    const record = await (0, _api.callApi)('POST', picker.list, {
      Title: text
    });
    add({
      ID: record.ID,
      Title: record.Title || text
    });
  };
  const isEditable = !readOnly && !disabled;
  return _react.default.createElement("div", {
    id: id,
    className: "search-picker"
  }, _react.default.createElement("ul", null, selectedIds.map(selectedId => _react.default.createElement("li", {
    key: selectedId
  }, titles[selectedId] || selectedId, isEditable && _react.default.createElement("button", {
    type: "button",
    onClick: () => update(selectedIds.filter(entry => entry !== selectedId))
  }, `Remove ${titles[selectedId] || selectedId}`)))), isEditable && _react.default.createElement(_react.default.Fragment, null, _react.default.createElement("input", {
    type: "search",
    "aria-label": "Search",
    value: text,
    onChange: event => setText(event.target.value)
  }), _react.default.createElement("ul", null, results.map(record => _react.default.createElement("li", {
    key: record.ID
  }, _react.default.createElement("button", {
    type: "button",
    onClick: () => add(record)
  }, record.Title)))), picker.create && text && _react.default.createElement("button", {
    type: "button",
    onClick: create
  }, `Create "${text}"`)));
};
SearchPicker.propTypes = {
  id: _propTypes.default.string,
  value: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.number, _propTypes.default.array]),
  onChange: _propTypes.default.func,
  readOnly: _propTypes.default.bool,
  disabled: _propTypes.default.bool,
  data: _propTypes.default.object
};
var _default = exports["default"] = (0, _FieldHolder.default)(SearchPicker);

/***/ }),

/***/ "./client/src/containers/AdminShell/fields/TreePicker.js":
/*!***************************************************************!*\
  !*** ./client/src/containers/AdminShell/fields/TreePicker.js ***!
  \***************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactQuery = __webpack_require__(/*! @tanstack/react-query */ "./node_modules/@tanstack/react-query/build/modern/index.cjs");
var _FieldHolder = _interopRequireDefault(__webpack_require__(/*! components/FieldHolder/FieldHolder */ "./client/src/components/FieldHolder/FieldHolder.js"));
var _api = __webpack_require__(/*! ../api */ "./client/src/containers/AdminShell/api.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const TreeBranch = ({
  list,
  parentId,
  selectedId,
  onSelect
}) => {
  const url = parentId === 0 ? `${list}?filter[ParentID]=0&limit=100` : `${list}/${parentId}/children?limit=100`;
  const {
    data,
    isLoading
  } = (0, _reactQuery.useQuery)({
    queryKey: ['tree', list, parentId],
    queryFn: () => (0, _api.callApi)('GET', url)
  });
  const [expanded, setExpanded] = (0, _react.useState)({});
  if (isLoading) {
    return _react.default.createElement("p", null, "Loading");
  }
  return _react.default.createElement("ul", {
    className: "tree-picker__branch"
  }, (data.items || []).map(item => _react.default.createElement("li", {
    key: item.ID
  }, _react.default.createElement("button", {
    type: "button",
    "aria-label": `Expand ${item.Title}`,
    onClick: () => setExpanded({
      ...expanded,
      [item.ID]: !expanded[item.ID]
    })
  }, expanded[item.ID] ? '-' : '+'), _react.default.createElement("button", {
    type: "button",
    className: String(item.ID) === String(selectedId) ? 'active' : '',
    onClick: () => onSelect(item)
  }, item.Title), expanded[item.ID] && _react.default.createElement(TreeBranch, {
    list: list,
    parentId: item.ID,
    selectedId: selectedId,
    onSelect: onSelect
  }))));
};
const TreePicker = ({
  id,
  value,
  onChange,
  readOnly,
  disabled,
  data
}) => {
  const picker = data && data.picker || {};
  const [isOpen, setIsOpen] = (0, _react.useState)(false);
  const [title, setTitle] = (0, _react.useState)(picker.selected && picker.selected[0] && picker.selected[0].Title || '');
  const currentId = Number(value) || 0;
  const select = item => {
    setTitle(item ? item.Title : '');
    onChange(null, {
      id,
      value: item ? Number(item.ID) : 0
    });
    setIsOpen(false);
  };
  return _react.default.createElement("div", {
    id: id,
    className: "tree-picker"
  }, _react.default.createElement("span", null, currentId ? `${title || 'Page'} (${currentId})` : 'Top level'), !readOnly && !disabled && _react.default.createElement("button", {
    type: "button",
    onClick: () => setIsOpen(!isOpen)
  }, "Choose"), isOpen && _react.default.createElement("div", {
    className: "tree-picker__tree"
  }, _react.default.createElement("button", {
    type: "button",
    onClick: () => select(null)
  }, "Top level"), _react.default.createElement(TreeBranch, {
    list: picker.list,
    parentId: 0,
    selectedId: currentId,
    onSelect: select
  })));
};
TreePicker.propTypes = {
  id: _propTypes.default.string,
  value: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.number]),
  onChange: _propTypes.default.func,
  readOnly: _propTypes.default.bool,
  disabled: _propTypes.default.bool,
  data: _propTypes.default.object
};
var _default = exports["default"] = (0, _FieldHolder.default)(TreePicker);

/***/ }),

/***/ "./client/src/containers/AdminShell/fields/UnsupportedField.js":
/*!*********************************************************************!*\
  !*** ./client/src/containers/AdminShell/fields/UnsupportedField.js ***!
  \*********************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const UnsupportedField = ({
  title,
  name,
  component,
  value,
  data
}) => {
  const className = data && data.unsupported ? data.unsupported.className : component;
  return _react.default.createElement("div", {
    className: "form-group field unsupported-field"
  }, _react.default.createElement("label", {
    className: "form__field-label"
  }, title || name), _react.default.createElement("div", {
    className: "form__field-description"
  }, `Not supported in the shell (${className}). Value: ${value === null || typeof value === 'undefined' ? '' : String(value)}`));
};
UnsupportedField.propTypes = {
  name: _propTypes.default.string,
  title: _propTypes.default.string,
  component: _propTypes.default.string,
  value: _propTypes.default.any,
  data: _propTypes.default.object
};
var _default = exports["default"] = UnsupportedField;

/***/ }),

/***/ "./client/src/containers/AdminShell/moduleLoader.js":
/*!**********************************************************!*\
  !*** ./client/src/containers/AdminShell/moduleLoader.js ***!
  \**********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.loadModule = exports.lazyComponent = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const defaultImporter = new Function('url', 'return import(url)');
const modules = {};
const components = {};
const loadModule = (url, importer = defaultImporter) => {
  if (!modules[url]) {
    modules[url] = importer(url).catch(error => {
      delete modules[url];
      throw error;
    });
  }
  return modules[url];
};
exports.loadModule = loadModule;
const lazyComponent = (url, importer = defaultImporter) => {
  if (!components[url]) {
    components[url] = _react.default.lazy(() => loadModule(url, importer).then(module => ({
      default: module.default
    })));
  }
  return components[url];
};
exports.lazyComponent = lazyComponent;

/***/ }),

/***/ "./client/src/containers/AdminShell/schemaFields.js":
/*!**********************************************************!*\
  !*** ./client/src/containers/AdminShell/schemaFields.js ***!
  \**********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.normaliseFields = exports.isStructural = exports.isStoreComponent = exports.flattenLeaves = exports.buildDefaultValues = void 0;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
const STORE_COMPONENTS = ['TreeDropdownField', 'GridField', 'SearchableDropdownField', 'ListboxField', 'PopoverField'];
const isStructural = field => Array.isArray(field.children) && field.children.length > 0;
exports.isStructural = isStructural;
const normaliseFields = (fields = [], stateFields = []) => fields.map(field => {
  const entry = (stateFields || []).find(({
    id
  }) => id === field.id);
  const merged = {
    ...field
  };
  if (entry) {
    merged.value = entry.value;
    merged.message = entry.message;
    merged.data = {
      ...(field.data || {}),
      ...(entry.data || {})
    };
  }
  if (isStructural(field)) {
    merged.children = normaliseFields(field.children, stateFields);
  }
  return merged;
});
exports.normaliseFields = normaliseFields;
const flattenLeaves = fields => fields.reduce((leaves, field) => isStructural(field) ? [...leaves, ...flattenLeaves(field.children)] : [...leaves, field], []);
exports.flattenLeaves = flattenLeaves;
const buildDefaultValues = fields => flattenLeaves(fields).filter(field => field.name && typeof field.value !== 'undefined').reduce((values, field) => ({
  ...values,
  [field.name]: field.value === null ? '' : field.value
}), {});
exports.buildDefaultValues = buildDefaultValues;
const isStoreComponent = name => STORE_COMPONENTS.includes(name);
exports.isStoreComponent = isStoreComponent;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/containers/EmotionCssCacheProvider/EmotionCssCacheProvider.js":
/*!************************************************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/containers/EmotionCssCacheProvider/EmotionCssCacheProvider.js ***!
  \************************************************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _cache = _interopRequireDefault(__webpack_require__(/*! @emotion/cache */ "./node_modules/@emotion/cache/dist/emotion-cache.browser.development.esm.js"));
var _react2 = __webpack_require__(/*! @emotion/react */ "./node_modules/@emotion/react/dist/emotion-react.browser.development.esm.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function EmotionCssCacheProvider({
  children
}) {
  if (!window.ssReactSelectCache) {
    window.ssReactSelectCache = (0, _cache.default)({
      key: 'react-select',
      insertionPoint: document.querySelector('title')
    });
  }
  return _react.default.createElement(_react2.CacheProvider, {
    value: window.ssReactSelectCache
  }, children);
}
var _default = exports["default"] = EmotionCssCacheProvider;

/***/ }),

/***/ "./client/src/containers/Form/Form.js":
/*!********************************************!*\
  !*** ./client/src/containers/Form/Form.js ***!
  \********************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reduxForm = __webpack_require__(/*! redux-form */ "./node_modules/redux-form/es/index.js");
var _Injector = __webpack_require__(/*! lib/Injector */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/Injector.js");
var _getFormState = _interopRequireDefault(__webpack_require__(/*! lib/getFormState */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/getFormState.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const InjectableForm = props => {
  const FormComponent = props.formComponent;
  const newProps = {
    ...props
  };
  delete newProps.formComponent;
  return _react.default.createElement(FormComponent, newProps);
};
InjectableForm.propTypes = {
  formComponent: _propTypes.default.elementType.isRequired
};
const InjectedForm = (0, _Injector.inject)(['Form'], formComponent => ({
  formComponent
}))(InjectableForm);
var _default = exports["default"] = (0, _reduxForm.reduxForm)({
  getFormState: _getFormState.default,
  destroyOnUnmount: false
})(InjectedForm);

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/containers/FormBuilderLoader/FormBuilderLoader.js":
/*!************************************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/containers/FormBuilderLoader/FormBuilderLoader.js ***!
  \************************************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.createFormIdentifierFromProps = exports.Component = void 0;
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
var _reactRedux = __webpack_require__(/*! react-redux */ "./node_modules/react-redux/dist/cjs/index.js");
var _redux = __webpack_require__(/*! redux */ "./node_modules/redux/dist/cjs/redux.cjs");
var _isomorphicFetch = _interopRequireDefault(__webpack_require__(/*! isomorphic-fetch */ "./node_modules/isomorphic-fetch/fetch-npm-browserify.js"));
var _deepFreezeStrict = _interopRequireDefault(__webpack_require__(/*! deep-freeze-strict */ "./node_modules/deep-freeze-strict/index.js"));
var _reduxForm = __webpack_require__(/*! redux-form */ "./node_modules/redux-form/es/index.js");
var _schemaFieldValues = _interopRequireDefault(__webpack_require__(/*! lib/schemaFieldValues */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/schemaFieldValues.js"));
var _createErrorBlock = __webpack_require__(/*! lib/createErrorBlock */ "./client/src/lib/createErrorBlock.js");
var schemaActions = _interopRequireWildcard(__webpack_require__(/*! state/schema/SchemaActions */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/schema/SchemaActions.js"));
var _merge = _interopRequireDefault(__webpack_require__(/*! merge */ "./node_modules/merge/lib/src/index.js"));
var _FormBuilder = _interopRequireWildcard(__webpack_require__(/*! components/FormBuilder/FormBuilder */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/components/FormBuilder/FormBuilder.js"));
var _getIn = _interopRequireDefault(__webpack_require__(/*! redux-form/lib/structure/plain/getIn */ "./node_modules/redux-form/lib/structure/plain/getIn.js"));
var _Injector = __webpack_require__(/*! lib/Injector */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/Injector.js");
var _getFormState = _interopRequireDefault(__webpack_require__(/*! lib/getFormState */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/getFormState.js"));
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const createFormIdentifierFromProps = ({
  identifier,
  schema = {}
}) => [identifier, schema.schema && schema.schema.name].filter(id => id).join('.');
exports.createFormIdentifierFromProps = createFormIdentifierFromProps;
const FormBuilderLoader = props => {
  const {
    autoFocus,
    loading,
    loadingComponent: LoadingComponent,
    onSubmit,
    onSubmitSuccess,
    refetchSchemaCriteria,
    refetchSchemaOnMount = true,
    schema: schemaProp,
    schemaUrl
  } = props;
  const [didError, setDidError] = (0, _react.useState)(false);
  const prevPropsRef = (0, _react.useRef)({
    schemaUrl,
    refetchSchemaCriteria
  });
  const propsRef = (0, _react.useRef)(props);
  propsRef.current = props;
  const getMessages = state => {
    const messages = {};
    if (state && state.fields) {
      state.fields.forEach(field => {
        if (field.message) {
          messages[field.name] = field.message;
        }
      });
    }
    return messages;
  };
  const getIdentifier = (propsParam = propsRef.current) => createFormIdentifierFromProps(propsParam);
  const reduceSchemaErrors = schema => {
    if (!schema.errors) {
      return schema;
    }
    let reduced = {
      ...schema
    };
    if (!reduced.state) {
      reduced = {
        ...reduced,
        state: propsRef.current.schema.state
      };
    }
    reduced = {
      ...reduced,
      state: {
        ...reduced.state,
        fields: reduced.state.fields.map(field => {
          let message = schema.errors.find(error => error.field === field.name);
          if (message) {
            message = (0, _createErrorBlock.createErrorHtml)([message.value]);
          }
          return {
            ...field,
            message
          };
        }),
        messages: schema.errors.filter(error => !error.field)
      }
    };
    delete reduced.errors;
    return (0, _deepFreezeStrict.default)(reduced);
  };
  const handleSubmit = (data, action, submitFn) => {
    let promise = null;
    const newSubmitFn = () => submitFn().then(formSchema => {
      let schema = formSchema;
      if (schema) {
        const explicitUpdatedState = typeof schema.state !== 'undefined';
        schema = reduceSchemaErrors(schema);
        propsRef.current.actions.schema.setSchema(propsRef.current.schemaUrl, schema, getIdentifier());
        if (explicitUpdatedState) {
          const schemaRef = schema.schema || propsRef.current.schema.schema;
          const formData = (0, _schemaFieldValues.default)(schemaRef, schema.state);
          propsRef.current.actions.reduxForm.initialize(getIdentifier(), formData);
        }
      }
      return schema;
    });
    if (typeof onSubmit === 'function') {
      promise = onSubmit(data, action, newSubmitFn);
    } else {
      promise = newSubmitFn();
    }
    if (!promise) {
      throw new Error('Promise was not returned for submitting');
    }
    return promise.then(formSchema => {
      if (!formSchema || !formSchema.state) {
        return formSchema;
      }
      const messages = getMessages(formSchema.state);
      if (Object.keys(messages).length) {
        throw new _reduxForm.SubmissionError(messages);
      }
      return formSchema;
    });
  };
  const overrideStateData = state => {
    if (!propsRef.current.stateOverrides || !state) {
      return state;
    }
    const fieldOverrides = propsRef.current.stateOverrides.fields;
    let fields = state.fields;
    if (fieldOverrides && fields) {
      fields = fields.map(field => {
        const fieldOverride = fieldOverrides.find(override => override.name === field.name);
        return fieldOverride ? _merge.default.recursive(true, field, fieldOverride) : field;
      });
    }
    return Object.assign({}, state, propsRef.current.stateOverrides, {
      fields
    });
  };
  const callFetch = headerValues => (0, _isomorphicFetch.default)(propsRef.current.schemaUrl, {
    headers: {
      'X-FormSchema-Request': headerValues.join(','),
      Accept: 'application/json'
    },
    credentials: 'same-origin'
  }).then(response => {
    if (response.status >= 200 && response.status < 300) {
      return response.json();
    }
    return new Promise((resolve, reject) => response.json().then(json => {
      reject({
        status: response.status,
        statusText: response.statusText,
        json
      });
    }).catch(() => {
      reject({
        status: response.status,
        statusText: response.statusText,
        json: {}
      });
    }));
  });
  const normaliseError = error => {
    if (error.json && error.json.errors) {
      return error.json;
    }
    if (error.status && error.statusText) {
      return {
        errors: [{
          code: error.status,
          value: error.statusText,
          type: 'error'
        }]
      };
    }
    const message = error.message || _i18n.default._t('Admin.UNKNOWN_ERROR', 'An unknown error has occurred.');
    return {
      errors: [{
        value: message,
        type: 'error'
      }]
    };
  };
  const fetchSchema = (schema = true, state = true, errors = true) => {
    if (propsRef.current.loading) {
      return Promise.resolve({});
    }
    const headerValues = ['auto', schema && 'schema', state && 'state', errors && 'errors'].filter(header => header);
    propsRef.current.actions.schema.setSchemaLoading(propsRef.current.schemaUrl, true);
    if (typeof propsRef.current.onFetchingSchema === 'function') {
      propsRef.current.onFetchingSchema();
    }
    return callFetch(headerValues).then(formSchema => {
      propsRef.current.actions.schema.setSchemaLoading(propsRef.current.schemaUrl, false);
      if (formSchema.errors) {
        if (typeof propsRef.current.onLoadingError === 'function') {
          propsRef.current.onLoadingError(formSchema);
        }
      } else if (typeof propsRef.current.onLoadingSuccess === 'function') {
        propsRef.current.onLoadingSuccess();
      }
      if (typeof formSchema.id !== 'undefined' && formSchema.state) {
        const overriddenSchema = Object.assign({}, formSchema, {
          state: overrideStateData(formSchema.state)
        });
        const identifier = createFormIdentifierFromProps({
          ...propsRef.current,
          schema: {
            ...propsRef.current.schema,
            ...overriddenSchema
          }
        });
        propsRef.current.actions.schema.setSchema(propsRef.current.schemaUrl, overriddenSchema, identifier);
        const schemaData = formSchema.schema || propsRef.current.schema.schema;
        const formData = (0, _schemaFieldValues.default)(schemaData, overriddenSchema.state);
        propsRef.current.actions.reduxForm.initialize(identifier, formData, false, {
          keepSubmitSucceeded: true
        });
        if (typeof propsRef.current.onReduxFormInit === 'function') {
          propsRef.current.onReduxFormInit();
        }
        return overriddenSchema;
      }
      return formSchema;
    }).catch(error => {
      setDidError(true);
      propsRef.current.actions.schema.setSchemaLoading(propsRef.current.schemaUrl, false);
      if (typeof propsRef.current.onLoadingError === 'function') {
        return propsRef.current.onLoadingError(normaliseError(error));
      }
      throw error;
    });
  };
  const handleAutofill = (field, value) => {
    propsRef.current.actions.reduxForm.autofill(getIdentifier(), field, value);
  };
  (0, _react.useEffect)(() => {
    if (refetchSchemaOnMount || !schemaProp) {
      fetchSchema();
    }
  }, []);
  (0, _react.useEffect)(() => {
    if (prevPropsRef.current.schemaUrl !== schemaUrl || prevPropsRef.current.refetchSchemaCriteria !== refetchSchemaCriteria) {
      fetchSchema();
    }
    prevPropsRef.current = {
      schemaUrl,
      refetchSchemaCriteria
    };
  }, [schemaUrl, refetchSchemaCriteria]);
  if (didError) {
    return null;
  }
  if (!schemaProp || !schemaProp.schema || loading) {
    return _react.default.createElement(LoadingComponent, {
      containerClass: "loading--form flexbox-area-grow"
    });
  }
  const builderProps = Object.assign({}, props, {
    refetchSchemaOnMount,
    form: getIdentifier(),
    onSubmitSuccess,
    onSubmit: handleSubmit,
    onAutofill: handleAutofill,
    autoFocus
  });
  return _react.default.createElement(_FormBuilder.default, builderProps);
};
exports.Component = FormBuilderLoader;
FormBuilderLoader.propTypes = Object.assign({}, _FormBuilder.basePropTypes, {
  actions: _propTypes.default.shape({
    schema: _propTypes.default.object,
    reduxFrom: _propTypes.default.object
  }),
  autoFocus: _propTypes.default.bool,
  identifier: _propTypes.default.string.isRequired,
  schemaUrl: _propTypes.default.string.isRequired,
  schema: _FormBuilder.schemaPropType,
  refetchSchemaOnMount: _propTypes.default.bool.isRequired,
  refetchSchemaCriteria: _propTypes.default.string,
  form: _propTypes.default.string,
  submitting: _propTypes.default.bool,
  onFetchingSchema: _propTypes.default.func,
  onReduxFormInit: _propTypes.default.func,
  loadingComponent: _propTypes.default.elementType.isRequired
});
const mapStateToProps = (state, ownProps) => {
  const schema = state.form.formSchemas[ownProps.schemaUrl];
  const identifier = createFormIdentifierFromProps({
    ...ownProps,
    schema
  });
  const reduxFormState = (0, _getIn.default)((0, _getFormState.default)(state), identifier);
  const submitting = reduxFormState && reduxFormState.submitting;
  const values = reduxFormState && reduxFormState.values;
  const stateOverrides = schema && schema.stateOverride;
  const loading = schema && schema.metadata && schema.metadata.loading;
  return {
    schema,
    submitting,
    values,
    stateOverrides,
    loading
  };
};
const mapDispatchToProps = dispatch => ({
  actions: {
    schema: (0, _redux.bindActionCreators)(schemaActions, dispatch),
    reduxForm: (0, _redux.bindActionCreators)({
      autofill: _reduxForm.autofill,
      initialize: _reduxForm.initialize
    }, dispatch)
  }
});
var _default = exports["default"] = (0, _redux.compose)((0, _Injector.inject)(['ReduxForm', 'ReduxFormField', 'Loading'], (ReduxForm, ReduxFormField, Loading) => ({
  loadingComponent: Loading,
  baseFormComponent: ReduxForm,
  baseFieldComponent: ReduxFormField
}), ({
  identifier
}) => identifier), (0, _reactRedux.connect)(mapStateToProps, mapDispatchToProps))(FormBuilderLoader);

/***/ }),

/***/ "./client/src/containers/ToastsContainer/ToastsContainer.js":
/*!******************************************************************!*\
  !*** ./client/src/containers/ToastsContainer/ToastsContainer.js ***!
  \******************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _Toasts = _interopRequireDefault(__webpack_require__(/*! components/Toasts/Toasts */ "./client/src/components/Toasts/Toasts.js"));
var _reactRedux = __webpack_require__(/*! react-redux */ "./node_modules/react-redux/dist/cjs/index.js");
var _redux = __webpack_require__(/*! redux */ "./node_modules/redux/dist/cjs/redux.cjs");
var toastsActions = _interopRequireWildcard(__webpack_require__(/*! state/toasts/ToastsActions */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/toasts/ToastsActions.js"));
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const ToastsContainer = ({
  toasts,
  actions: {
    dismiss,
    pause,
    resume
  }
}) => _react.default.createElement(_Toasts.default, {
  toasts: toasts,
  onDismiss: dismiss,
  onPause: pause,
  onResume: resume
});
const mapStateToProps = ({
  toasts: {
    toasts
  }
}) => ({
  toasts
});
const mapDispatchToProps = dispatch => ({
  actions: (0, _redux.bindActionCreators)(toastsActions, dispatch)
});
var _default = exports["default"] = (0, _reactRedux.connect)(mapStateToProps, mapDispatchToProps)(ToastsContainer);

/***/ }),

/***/ "./client/src/hooks/useTabContext.js":
/*!*******************************************!*\
  !*** ./client/src/hooks/useTabContext.js ***!
  \*******************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.TabContext = void 0;
exports.injectTabContext = injectTabContext;
exports.useTabFirstShow = useTabFirstShow;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const TabContext = exports.TabContext = _react.default.createContext(false);
function useTabContext() {
  return (0, _react.useContext)(TabContext);
}
function injectTabContext(Component) {
  return props => {
    const tabContext = useTabContext();
    return _react.default.createElement(Component, _extends({}, props, {
      tabContext: tabContext
    }));
  };
}
function useTabFirstShow(callback) {
  const tabContext = useTabContext();
  const readyToShow = !tabContext || tabContext.isOnActiveTab;
  const [shownOnce, setShownOnce] = (0, _react.useState)(false);
  (0, _react.useEffect)(() => {
    if (!readyToShow) {
      return;
    }
    setShownOnce(true);
    callback(tabContext);
  }, [shownOnce || readyToShow]);
}
var _default = exports["default"] = useTabContext;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/Backend.js":
/*!*************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/Backend.js ***!
  \*************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _isomorphicFetch = _interopRequireDefault(__webpack_require__(/*! isomorphic-fetch */ "./node_modules/isomorphic-fetch/fetch-npm-browserify.js"));
var _es6Promise = _interopRequireDefault(__webpack_require__(/*! es6-promise */ "./node_modules/es6-promise/dist/es6-promise.js"));
var _qs = _interopRequireDefault(__webpack_require__(/*! qs */ "./node_modules/qs/lib/index.js"));
var _merge = _interopRequireDefault(__webpack_require__(/*! merge */ "./node_modules/merge/lib/src/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
_es6Promise.default.polyfill();
function checkStatus(response) {
  let ret = null;
  let error = null;
  if (response.status >= 200 && response.status < 300) {
    ret = response;
  } else {
    error = new Error(response.statusText);
    error.response = response;
    throw error;
  }
  return ret;
}
function encodeBody(data) {
  let encodedData = null;
  if (data instanceof FormData || typeof data === 'string') {
    encodedData = data;
  } else if (data && typeof data === 'object') {
    encodedData = JSON.stringify(data);
  } else {
    throw new Error('Invalid body type');
  }
  return encodedData;
}
function encode(contentType, data) {
  switch (contentType) {
    case 'application/x-www-form-urlencoded':
      return _qs.default.stringify(data);
    case 'application/json':
    case 'application/x-json':
    case 'application/x-javascript':
    case 'text/javascript':
    case 'text/x-javascript':
    case 'text/x-json':
      return JSON.stringify(data);
    default:
      throw new Error(`Can\'t encode format: ${contentType}`);
  }
}
function decode(contentType, text) {
  const mimeType = contentType ? contentType.split(';')[0].trim() : '';
  switch (mimeType) {
    case 'application/x-www-form-urlencoded':
      return _qs.default.parse(text);
    case 'application/json':
    case 'application/x-json':
    case 'application/x-javascript':
    case 'text/javascript':
    case 'text/x-javascript':
    case 'text/x-json':
      return JSON.parse(text);
    default:
      throw new Error(`Can\'t decode format: ${contentType}`);
  }
}
function addQuerystring(url, querystring) {
  if (querystring === '') {
    return url;
  }
  if (url.match(/\?/)) {
    return `${url}&${querystring}`;
  }
  return `${url}?${querystring}`;
}
function parseResponse(response) {
  return response.text().then(body => decode(response.headers.get('Content-Type'), body));
}
function applySchemaToData(payloadSchema, data) {
  return Object.keys(data).reduce((prev, key) => {
    const schema = payloadSchema[key];
    if (schema && (schema.remove === true || schema.querystring === true)) {
      return prev;
    }
    return Object.assign(prev, {
      [key]: data[key]
    });
  }, {});
}
function applySchemaToUrl(payloadSchema, url, data, opts = {
  setFromData: false
}) {
  let newUrl = url;
  const queryData = Object.keys(data).reduce((prev, key) => {
    const schema = payloadSchema[key];
    const includeThroughSetFromData = opts.setFromData === true && !(schema && schema.remove === true);
    const includeThroughSpec = schema && schema.querystring === true && schema.remove !== true;
    if (includeThroughSetFromData || includeThroughSpec) {
      return Object.assign(prev, {
        [key]: data[key]
      });
    }
    return prev;
  }, {});
  const encodedQuery = encode('application/x-www-form-urlencoded', queryData);
  newUrl = addQuerystring(newUrl, encodedQuery);
  newUrl = Object.keys(payloadSchema).reduce((prev, key) => {
    const replacement = payloadSchema[key].urlReplacement;
    if (replacement) {
      return prev.replace(replacement, data[key]);
    }
    return prev;
  }, newUrl);
  return newUrl;
}
class Backend {
  constructor() {
    this.fetch = _isomorphicFetch.default;
  }
  createEndpointFetcher(endpointSpec) {
    const refinedSpec = Object.assign({
      method: 'get',
      payloadFormat: 'application/x-www-form-urlencoded',
      responseFormat: 'application/json',
      payloadSchema: {},
      defaultData: {}
    }, endpointSpec);
    const formatShortcuts = {
      json: 'application/json',
      urlencoded: 'application/x-www-form-urlencoded'
    };
    ['payloadFormat', 'responseFormat'].forEach(key => {
      if (formatShortcuts[refinedSpec[key]]) refinedSpec[key] = formatShortcuts[refinedSpec[key]];
    });
    return (data = {}, headers = {}) => {
      const mergedHeaders = Object.assign({}, headers, {
        Accept: refinedSpec.responseFormat,
        'Content-Type': refinedSpec.payloadFormat
      });
      const mergedData = _merge.default.recursive({}, refinedSpec.defaultData, data);
      const url = applySchemaToUrl(refinedSpec.payloadSchema, refinedSpec.url, mergedData, {
        setFromData: refinedSpec.method.toLowerCase() === 'get'
      });
      const encodedData = refinedSpec.method.toLowerCase() !== 'get' ? encode(refinedSpec.payloadFormat, applySchemaToData(refinedSpec.payloadSchema, mergedData)) : '';
      const args = refinedSpec.method.toLowerCase() === 'get' ? [url, mergedHeaders] : [url, encodedData, mergedHeaders];
      return this[refinedSpec.method.toLowerCase()](...args).then(parseResponse);
    };
  }
  get(url, headers = {}) {
    return this.fetch(url, {
      method: 'get',
      credentials: 'same-origin',
      headers
    }).then(checkStatus);
  }
  post(url, data = {}, headers = {}) {
    const defaultHeaders = {
      'Content-Type': 'application/x-www-form-urlencoded'
    };
    return this.fetch(url, {
      method: 'post',
      credentials: 'same-origin',
      body: encodeBody(data),
      headers: Object.assign({}, defaultHeaders, headers)
    }).then(checkStatus);
  }
  put(url, data = {}, headers = {}) {
    return this.fetch(url, {
      method: 'put',
      credentials: 'same-origin',
      body: encodeBody(data),
      headers
    }).then(checkStatus);
  }
  delete(url, data = {}, headers = {}) {
    return this.fetch(url, {
      method: 'delete',
      credentials: 'same-origin',
      body: encodeBody(data),
      headers
    }).then(checkStatus);
  }
}
const backend = new Backend();
var _default = exports["default"] = backend;

/***/ }),

/***/ "./client/src/lib/Config.js":
/*!**********************************!*\
  !*** ./client/src/lib/Config.js ***!
  \**********************************/
/***/ (function(__unused_webpack_module, exports) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
class Config {
  static get(key) {
    return window.ss.config[key];
  }
  static getAll() {
    return window.ss.config;
  }
  static getSection(key) {
    return window.ss.config.sections.find(section => section.name === key);
  }
  static getCurrentSection() {}
}
var _default = exports["default"] = Config;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/Injector.js":
/*!**************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/Injector.js ***!
  \**************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
Object.defineProperty(exports, "inject", ({
  enumerable: true,
  get: function () {
    return _inject.default;
  }
}));
Object.defineProperty(exports, "loadComponent", ({
  enumerable: true,
  get: function () {
    return _loadComponent.default;
  }
}));
Object.defineProperty(exports, "provideContext", ({
  enumerable: true,
  get: function () {
    return _provideContext.default;
  }
}));
Object.defineProperty(exports, "provideInjector", ({
  enumerable: true,
  get: function () {
    return _provideInjector.default;
  }
}));
Object.defineProperty(exports, "withInjector", ({
  enumerable: true,
  get: function () {
    return _withInjector.default;
  }
}));
var _provideInjector = _interopRequireDefault(__webpack_require__(/*! ./dependency-injection/provideInjector */ "./client/src/lib/dependency-injection/provideInjector.js"));
var _provideContext = _interopRequireDefault(__webpack_require__(/*! ./dependency-injection/provideContext */ "./client/src/lib/dependency-injection/provideContext.js"));
var _withInjector = _interopRequireDefault(__webpack_require__(/*! ./dependency-injection/withInjector */ "./client/src/lib/dependency-injection/withInjector.js"));
var _inject = _interopRequireDefault(__webpack_require__(/*! ./dependency-injection/inject */ "./client/src/lib/dependency-injection/inject.js"));
var _loadComponent = _interopRequireDefault(__webpack_require__(/*! ./dependency-injection/loadComponent */ "./client/src/lib/dependency-injection/loadComponent.js"));
var _Container = _interopRequireDefault(__webpack_require__(/*! ./dependency-injection/Container */ "./client/src/lib/dependency-injection/Container.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
var _default = exports["default"] = _Container.default;

/***/ }),

/***/ "./client/src/lib/castStringToElement.js":
/*!***********************************************!*\
  !*** ./client/src/lib/castStringToElement.js ***!
  \***********************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = castStringToElement;
exports.mapHighlight = mapHighlight;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
function mapHighlight(haystack, needle, Tag) {
  let index = 0;
  let search = haystack;
  const results = [];
  const part = needle.toLocaleLowerCase();
  while (index !== -1) {
    index = search.toLocaleLowerCase().indexOf(part);
    if (index !== -1) {
      const next = index + needle.length;
      const start = search.substring(0, index);
      const found = search.substring(index, next);
      const end = search.substring(next);
      if (start.length) {
        results.push(start);
      }
      results.push(Tag ? _react.default.createElement(Tag, {
        key: results.length / 2
      }, found) : found);
      search = end;
    }
  }
  results.push(search);
  return results;
}
function castStringToElement(Container, value, props = {}) {
  if (value && typeof value.react !== 'undefined') {
    return _react.default.createElement(Container, props, value.react);
  }
  if (value && typeof value.html !== 'undefined') {
    if (value.html !== null) {
      const html = {
        __html: value.html
      };
      return _react.default.createElement(Container, _extends({}, props, {
        dangerouslySetInnerHTML: html
      }));
    }
    return null;
  }
  let body = null;
  if (value && typeof value.text !== 'undefined') {
    body = value.text;
  } else {
    body = value;
  }
  if (body && typeof body === 'object') {
    throw new Error(`Unsupported string value ${JSON.stringify(body)}`);
  }
  if (body !== null && typeof body !== 'undefined') {
    return _react.default.createElement(Container, props, body);
  }
  return null;
}

/***/ }),

/***/ "./client/src/lib/createClassMap.js":
/*!******************************************!*\
  !*** ./client/src/lib/createClassMap.js ***!
  \******************************************/
/***/ (function(__unused_webpack_module, exports) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
const createClassMap = classesStr => {
  const classConfig = {};
  if (classesStr) {
    classesStr.split(' ').forEach(className => {
      if (className !== '') {
        classConfig[className] = true;
      }
    });
  }
  return classConfig;
};
var _default = exports["default"] = createClassMap;

/***/ }),

/***/ "./client/src/lib/createErrorBlock.js":
/*!********************************************!*\
  !*** ./client/src/lib/createErrorBlock.js ***!
  \********************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.createErrorHtml = exports.createErrorBlock = void 0;
var _react = _interopRequireDefault(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const createErrorHtml = errors => ({
  type: 'error',
  value: {
    react: errors.map((error, index) => _react.default.createElement("span", {
      key: index,
      className: "form__validation-message"
    }, error))
  },
  rawValue: errors
});
exports.createErrorHtml = createErrorHtml;
const createErrorBlock = errors => Object.entries(errors).reduce((prev, curr) => {
  const [fieldName, messages] = curr;
  if (!messages || !messages.length) {
    return prev;
  }
  const messageList = Array.isArray(messages) ? messages : [messages];
  return {
    ...prev,
    [fieldName]: createErrorHtml(messageList)
  };
}, {});
exports.createErrorBlock = createErrorBlock;
var _default = exports["default"] = createErrorBlock;

/***/ }),

/***/ "./client/src/lib/dependency-injection/Container.js":
/*!**********************************************************!*\
  !*** ./client/src/lib/dependency-injection/Container.js ***!
  \**********************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _buildInjectorContainer = _interopRequireDefault(__webpack_require__(/*! ./buildInjectorContainer */ "./client/src/lib/dependency-injection/buildInjectorContainer.js"));
var _buildComponentContainer = _interopRequireDefault(__webpack_require__(/*! ./buildComponentContainer */ "./client/src/lib/dependency-injection/buildComponentContainer.js"));
var _buildReducerContainer = _interopRequireDefault(__webpack_require__(/*! ./buildReducerContainer */ "./client/src/lib/dependency-injection/buildReducerContainer.js"));
var _buildFormContainer = _interopRequireDefault(__webpack_require__(/*! ./buildFormContainer */ "./client/src/lib/dependency-injection/buildFormContainer.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const Injector = (0, _buildInjectorContainer.default)();
Injector.register('component', (0, _buildComponentContainer.default)());
Injector.register('reducer', (0, _buildReducerContainer.default)());
Injector.register('form', (0, _buildFormContainer.default)());
var _default = exports["default"] = Injector;

/***/ }),

/***/ "./client/src/lib/dependency-injection/FormStateManager.js":
/*!*****************************************************************!*\
  !*** ./client/src/lib/dependency-injection/FormStateManager.js ***!
  \*****************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _classnames = _interopRequireDefault(__webpack_require__(/*! classnames */ "./node_modules/classnames/index.js"));
var _setIn = _interopRequireDefault(__webpack_require__(/*! redux-form/lib/structure/plain/setIn */ "./node_modules/redux-form/lib/structure/plain/setIn.js"));
var _reduxForm = __webpack_require__(/*! redux-form */ "./node_modules/redux-form/es/index.js");
var _schemaFieldValues = __webpack_require__(/*! lib/schemaFieldValues */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/schemaFieldValues.js");
var _createClassMap = _interopRequireDefault(__webpack_require__(/*! ../createClassMap */ "./client/src/lib/createClassMap.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const getFormState = state => state;
class FormStateManager {
  constructor(schema, reduxFormState) {
    const state = schema.state || {};
    const fields = state.fields || [];
    this.schema = {
      ...schema,
      state: {
        ...state,
        fields: [...fields]
      }
    };
    this.mockGlobalState = (0, _setIn.default)({}, schema.name, reduxFormState);
  }
  getFieldByName(fieldName) {
    const schemaForm = {
      fields: [],
      actions: [],
      ...this.schema.schema
    };
    const fields = [...schemaForm.fields, ...schemaForm.actions];
    const schema = (0, _schemaFieldValues.findField)(fields, fieldName);
    const state = this.schema.state.fields.find(field => field.name === fieldName);
    return (0, _schemaFieldValues.schemaMerge)(schema, state);
  }
  mutateField(fieldName, updater) {
    const fieldList = this.schema.state.fields || [];
    const fieldIndex = fieldList.findIndex(field => field.name === fieldName);
    if (fieldIndex < 0) {
      return this;
    }
    const fields = [...fieldList];
    const field = this.getFieldByName(fieldName);
    fields[fieldIndex] = (0, _schemaFieldValues.schemaMerge)(field, updater(field));
    this.schema.state.fields = fields;
    return this;
  }
  updateField(fieldName, update) {
    return this.mutateField(fieldName, field => ({
      ...field,
      ...update
    }));
  }
  updateFields(updates) {
    Object.keys(updates).forEach(key => {
      this.updateField(key, updates[key]);
    });
    return this;
  }
  setFieldComponent(fieldName, component) {
    return this.updateField(fieldName, {
      component
    });
  }
  setFieldClass(fieldName, className, active = true) {
    return this.mutateField(fieldName, field => {
      const classConfig = (0, _createClassMap.default)(field.extraClass);
      classConfig[className] = active;
      return {
        ...field,
        extraClass: (0, _classnames.default)(classConfig)
      };
    });
  }
  addFieldClass(fieldName, className) {
    return this.setFieldClass(fieldName, className, true);
  }
  removeFieldClass(fieldName, className) {
    return this.setFieldClass(fieldName, className, false);
  }
  getValues() {
    return (0, _reduxForm.getFormValues)(this.schema.name, getFormState)(this.mockGlobalState) || {};
  }
  getValue(fieldName) {
    return this.getValues()[fieldName];
  }
  isDirty() {
    return (0, _reduxForm.isDirty)(this.schema.name, getFormState)(this.mockGlobalState);
  }
  isPristine() {
    return (0, _reduxForm.isPristine)(this.schema.name, getFormState)(this.mockGlobalState);
  }
  isValid() {
    return (0, _reduxForm.isValid)(this.schema.name, getFormState)(this.mockGlobalState);
  }
  isInvalid() {
    return (0, _reduxForm.isInvalid)(this.schema.name, getFormState)(this.mockGlobalState);
  }
  getState() {
    return this.schema;
  }
}
var _default = exports["default"] = FormStateManager;

/***/ }),

/***/ "./client/src/lib/dependency-injection/FormValidationManager.js":
/*!**********************************************************************!*\
  !*** ./client/src/lib/dependency-injection/FormValidationManager.js ***!
  \**********************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
class FormValidationManager {
  constructor(values) {
    this.values = values;
    this.errorMap = {};
  }
  addError(fieldName, message) {
    if (!this.fieldExists(fieldName)) {
      throw new Error(`Tried to add error to non-existent field: ${fieldName}`);
    }
    if (!this.errorMap[fieldName]) {
      this.errorMap[fieldName] = [];
    }
    this.errorMap[fieldName] = [...this.errorMap[fieldName], message];
    return this;
  }
  addErrors(map) {
    Object.entries(map).forEach(entry => {
      const [fieldName] = entry;
      let [, messages] = entry;
      if (!Array.isArray(messages)) {
        messages = [messages];
      }
      messages.forEach(message => this.addError(fieldName, message));
    });
    return this;
  }
  clearErrors(fieldName) {
    if (!this.fieldExists(fieldName)) {
      throw new Error(`Tried to clear errors for non-existent field: ${fieldName}`);
    }
    delete this.errorMap[fieldName];
    return this;
  }
  hasError(fieldName) {
    return this.fieldExists(fieldName) && !!this.getErrors(fieldName).length;
  }
  fieldExists(field) {
    return Object.keys(this.values).includes(field);
  }
  getErrors(fieldName) {
    if (!this.fieldExists(fieldName)) {
      throw new Error(`Tried to get errors for non-existent field: ${fieldName}`);
    }
    return this.errorMap[fieldName] || [];
  }
  reset() {
    this.errorMap = {};
  }
  getState() {
    return this.errorMap;
  }
}
var _default = exports["default"] = FormValidationManager;

/***/ }),

/***/ "./client/src/lib/dependency-injection/MiddlewareRegistry.js":
/*!*******************************************************************!*\
  !*** ./client/src/lib/dependency-injection/MiddlewareRegistry.js ***!
  \*******************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.GLOBAL_CONTEXT = void 0;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _toposort = _interopRequireDefault(__webpack_require__(/*! toposort */ "./node_modules/toposort/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const BEFORE = 'before';
const AFTER = 'after';
const GRAPH_HEAD = '__HEAD__';
const GRAPH_TAIL = '__TAIL__';
const PRIORITIES = [BEFORE, AFTER];
const GLOBAL_CONTEXT = exports.GLOBAL_CONTEXT = '__GLOBAL__';
const WILDCARD = '*';
const validateMeta = meta => {
  PRIORITIES.forEach(k => {
    if (typeof meta[k] !== 'undefined' && typeof meta[k] !== 'string' && !Array.isArray(meta[k])) {
      throw new Error(`Middleware key ${k} must be a string or array`);
    }
  });
};
const checkWildcard = middleware => {
  let wildcard = null;
  PRIORITIES.forEach(PRIORITY => {
    if (middleware[PRIORITY].includes(WILDCARD)) {
      if (middleware[PRIORITY].length > 1) {
        throw new Error(`
          Key ${PRIORITY} on ${middleware.name} should only specify one key 
          if using the "${WILDCARD}" wildcard
        `);
      } else if (wildcard) {
        throw new Error(`
          Cannot specify a ${PRIORITY} rule on ${middleware.name} if a wildcard 
          has been specified
        `);
      } else {
        wildcard = PRIORITY;
      }
    }
  });
  return wildcard;
};
class MiddlewareRegistry {
  constructor() {
    this._middlewares = [];
    this._contextCache = {};
  }
  sort() {
    const GRAPH_INIT = [GRAPH_HEAD, GRAPH_TAIL];
    const graph = [GRAPH_INIT];
    let sortedMiddlewares = [];
    this._middlewares.forEach(middleware => {
      const {
        name
      } = middleware;
      const wildcard = checkWildcard(middleware);
      if (wildcard === AFTER) {
        graph.push([GRAPH_TAIL, name]);
      } else if (wildcard === BEFORE) {
        graph.push([name, GRAPH_HEAD]);
      } else {
        graph.push([name, GRAPH_TAIL]);
        graph.push([GRAPH_HEAD, name]);
        middleware[BEFORE].forEach(beforeEntry => {
          graph.push([name, beforeEntry]);
        });
        middleware[AFTER].forEach(afterEntry => {
          graph.push([afterEntry, name]);
        });
      }
    });
    (0, _toposort.default)(graph).filter(item => !GRAPH_INIT.includes(item)).forEach(name => {
      sortedMiddlewares = sortedMiddlewares.concat(this._middlewares.filter(m => m.name === name));
    });
    this._middlewares = sortedMiddlewares;
    return this;
  }
  add(meta, factory, contextList) {
    validateMeta(meta);
    this._contextCache = {};
    let context = contextList;
    if (!context || !context.length) {
      context = [GLOBAL_CONTEXT];
    } else if (!Array.isArray(context)) {
      context = [context];
    }
    const normalised = {
      ...meta,
      factory,
      context
    };
    PRIORITIES.forEach(k => {
      if (!Array.isArray(meta[k])) {
        normalised[k] = meta[k] ? [meta[k]] : [];
      } else {
        normalised[k] = meta[k];
      }
    });
    if (PRIORITIES.every(p => !normalised[p].length)) {
      normalised[AFTER] = [GRAPH_HEAD];
      normalised[BEFORE] = [GRAPH_TAIL];
    }
    this._middlewares.push(normalised);
    return this;
  }
  getMatchesForContext(context = GLOBAL_CONTEXT) {
    if (!this._contextCache[context]) {
      const requestedContext = context.split('.');
      this._contextCache[context] = this._middlewares.filter(middleware => middleware.context[0] === GLOBAL_CONTEXT || middleware.context.every((part, index) => part === WILDCARD || requestedContext[index] === part));
    }
    return this._contextCache[context];
  }
}
var _default = exports["default"] = MiddlewareRegistry;

/***/ }),

/***/ "./client/src/lib/dependency-injection/buildBaseContainer.js":
/*!*******************************************************************!*\
  !*** ./client/src/lib/dependency-injection/buildBaseContainer.js ***!
  \*******************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
__webpack_require__(/*! core-js/modules/es.array.includes.js */ "./node_modules/core-js/modules/es.array.includes.js");
var _redux = __webpack_require__(/*! redux */ "./node_modules/redux/dist/cjs/redux.cjs");
var _MiddlewareRegistry = _interopRequireWildcard(__webpack_require__(/*! ./MiddlewareRegistry */ "./client/src/lib/dependency-injection/MiddlewareRegistry.js"));
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const buildBaseContainer = () => ({
  middlewareRegistries: {},
  services: {},
  factories: {},
  factoryCache: {},
  initialised: false,
  isProtected() {
    if (this.initialised) {
      throw new Error('Cannot mutate DI container after it has been initialised');
    }
  },
  get(key, context) {
    if (!this.initialised) {
      throw new Error(`
      Injector.get(): Attempted to access DI layer before it was initialised.
      Did you forget to invoke Injector.load()?`);
    }
    const factory = this.factories[key];
    if (!factory) {
      throw new Error(`Injector.get(): Component ${key} does not exist`);
    }
    return factory(context);
  },
  customise(meta, key, factory) {
    this.isProtected();
    const [serviceName, ...context] = key.split('.');
    let registry = this.middlewareRegistries[serviceName];
    if (!registry) {
      registry = new _MiddlewareRegistry.default();
      this.middlewareRegistries = {
        ...this.middlewareRegistries,
        [serviceName]: registry
      };
    }
    registry.add(meta, factory, context);
  },
  load() {
    this.isProtected();
    this.factories = Object.keys(this.services).reduce((factories, key) => {
      const middleware = this.middlewareRegistries[key];
      if (middleware) {
        middleware.sort();
        return {
          ...factories,
          [key]: (context = _MiddlewareRegistry.GLOBAL_CONTEXT) => {
            const cacheKey = `${key}__${context}`;
            if (!this.factoryCache[cacheKey]) {
              const matches = middleware.getMatchesForContext(context);
              this.factoryCache[cacheKey] = this.getFactory(key, matches);
            }
            return this.factoryCache[cacheKey];
          }
        };
      }
      return {
        ...factories,
        [key]: () => this.getFactory(key, [])
      };
    }, {});
    this.initialised = true;
  },
  register(key, value, {
    force
  } = {}) {
    this.isProtected();
    if (this.services[key] && force !== true) {
      throw new Error(`
      Tried to register service '${key}' more than once. This practice is discouraged. Consider
      using Injector.update() to enhance the service rather than override it completely.
      Otherwise, invoke the register() function with { force: true } as the third argument.
     `);
    }
    this.services = {
      ...this.services,
      [key]: value
    };
  },
  registerMany(map, {
    force
  } = {}) {
    this.isProtected();
    const mapKeys = Object.keys(map);
    const existing = Object.keys(this.services).filter(service => mapKeys.includes(service));
    if (existing.length && force !== true) {
      const list = existing.join(', ');
      throw new Error(`
      Tried to register services (${list}) more than once. This practice is discouraged. Consider
      using Injector.update() to enhance the service rather than override it completely.
      Otherwise, invoke the register() function with { force: true } as the third argument.
     `);
    }
    this.services = {
      ...this.services,
      ...map
    };
  },
  transform(name, callback, priorities = {}) {
    this.isProtected();
    callback(this.createTransformer(name, priorities));
  },
  createTransformer(name, priorities) {
    return (key, wrapper) => {
      this.customise({
        name,
        ...priorities
      }, key, wrapper);
    };
  },
  getFactory(key, middlewareMatches) {
    const service = this.services[key];
    const middlewares = middlewareMatches.map(m => m.factory);
    return (0, _redux.compose)(...middlewares)(service);
  }
});
var _default = exports["default"] = buildBaseContainer;

/***/ }),

/***/ "./client/src/lib/dependency-injection/buildComponentContainer.js":
/*!************************************************************************!*\
  !*** ./client/src/lib/dependency-injection/buildComponentContainer.js ***!
  \************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _buildBaseContainer = _interopRequireDefault(__webpack_require__(/*! ./buildBaseContainer */ "./client/src/lib/dependency-injection/buildBaseContainer.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const createDisplayName = (original, transforms) => {
  const componentName = original.displayName || original.name || 'Component';
  const names = [componentName, ...transforms];
  return names.reduce((acc, curr) => `${curr}(${acc})`);
};
const buildComponentContainer = (base = (0, _buildBaseContainer.default)()) => ({
  ...base,
  get(key, context, ...args) {
    const service = base.get.call(this, key, context, ...args);
    if (service.displayName && service.displayName.match(/\]$/)) {
      return service;
    }
    const componentName = service.displayName || service.name || 'Component';
    const componentKey = context ? `[${context}]` : '';
    service.displayName = `${componentName}${componentKey}`;
    return service;
  },
  createTransformer(name, priorities) {
    return (key, wrapper, displayName) => {
      this.customise({
        name,
        ...priorities,
        displayName
      }, key, wrapper);
    };
  },
  getFactory(key, middlewareMatches) {
    const factory = base.getFactory.call(this, key, middlewareMatches);
    const names = middlewareMatches.map(middleware => middleware.displayName || middleware.name);
    factory.displayName = createDisplayName(this.services[key], names);
    return factory;
  }
});
var _default = exports["default"] = buildComponentContainer;

/***/ }),

/***/ "./client/src/lib/dependency-injection/buildFormContainer.js":
/*!*******************************************************************!*\
  !*** ./client/src/lib/dependency-injection/buildFormContainer.js ***!
  \*******************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = exports.VALIDATION_MIDDLEWARE_SERVICE = exports.SCHEMA_MIDDLEWARE_SERVICE = void 0;
var _buildBaseContainer = _interopRequireDefault(__webpack_require__(/*! ./buildBaseContainer */ "./client/src/lib/dependency-injection/buildBaseContainer.js"));
var _FormStateManager = _interopRequireDefault(__webpack_require__(/*! ./FormStateManager */ "./client/src/lib/dependency-injection/FormStateManager.js"));
var _FormValidationManager = _interopRequireDefault(__webpack_require__(/*! ./FormValidationManager */ "./client/src/lib/dependency-injection/FormValidationManager.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const SCHEMA_MIDDLEWARE_SERVICE = exports.SCHEMA_MIDDLEWARE_SERVICE = 'FormSchemaMiddleware';
const VALIDATION_MIDDLEWARE_SERVICE = exports.VALIDATION_MIDDLEWARE_SERVICE = 'FormValidationMiddleware';
const buildFormContainer = (base = (0, _buildBaseContainer.default)()) => ({
  ...base,
  services: {
    [SCHEMA_MIDDLEWARE_SERVICE]: state => state,
    [VALIDATION_MIDDLEWARE_SERVICE]: (values, errors = {}) => errors
  },
  register() {
    throw new Error(`
      Attempted to register a service on Injector.form. This container accepts only two
      services by design (${SCHEMA_MIDDLEWARE_SERVICE} and ${VALIDATION_MIDDLEWARE_SERVICE}) 
      for updating form schema and adding validation, respectively. Consider using a more
      generic container, e.g. Injector.reducer.
    `);
  },
  registerMany() {
    this.register();
  },
  getSchema(context, ...args) {
    return base.get.call(this, SCHEMA_MIDDLEWARE_SERVICE, context, ...args);
  },
  getValidation(context, ...args) {
    return base.get.call(this, VALIDATION_MIDDLEWARE_SERVICE, context, ...args);
  },
  createTransformer(name, priorities) {
    const factory = serviceName => (context, wrapper) => base.customise.call(this, {
      name,
      ...priorities
    }, `${serviceName}.${context}`, wrapper);
    return {
      alterSchema: factory(SCHEMA_MIDDLEWARE_SERVICE),
      addValidation: factory(VALIDATION_MIDDLEWARE_SERVICE)
    };
  },
  getFactory(key, middlewareMatches) {
    const factories = middlewareMatches.map(middleware => middleware.factory);
    if (key === SCHEMA_MIDDLEWARE_SERVICE) {
      return this.getSchemaReducer(factories);
    } else if (key === VALIDATION_MIDDLEWARE_SERVICE) {
      return this.getValidationReducer(factories);
    }
    throw new Error(`Invalid service for form injector: ${key}`);
  },
  getSchemaReducer(factories) {
    return (formSchemaState, reduxFormState) => factories.reduce((currentState, currentFactory) => {
      const manager = new _FormStateManager.default(currentState, reduxFormState);
      const modifications = currentFactory(manager);
      return {
        ...currentState,
        ...modifications
      };
    }, formSchemaState);
  },
  getValidationReducer(factories) {
    return (values, schema) => {
      const validation = new _FormValidationManager.default(values);
      factories.forEach(factory => factory(values, validation, schema));
      return validation.getState();
    };
  }
});
var _default = exports["default"] = buildFormContainer;

/***/ }),

/***/ "./client/src/lib/dependency-injection/buildInjectorContainer.js":
/*!***********************************************************************!*\
  !*** ./client/src/lib/dependency-injection/buildInjectorContainer.js ***!
  \***********************************************************************/
/***/ (function(__unused_webpack_module, exports) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
const buildInjectorContainer = () => ({
  services: {},
  initialised: false,
  callbacks: [],
  onInit: null,
  register(key, value, {
    force
  } = {}) {
    if (this.initialised) {
      throw new Error('Cannot mutate DI container after it has been initialised');
    }
    if (this.services[key] && force !== true) {
      throw new Error(`
      Tried to register service ${key} more than once. This practice is discouraged. Consider
      using Injector.update() to enhance the service rather than override it completely.
      Otherwise, invoke the register() function with { force: true } as the third argument.
     `);
    }
    if (typeof this[key] !== 'undefined' && !this.services[key]) {
      throw new Error(`
      Tried to register service ${key} which is a reserved keyword. This would affect the behaviour
      of this API class, so it is forbidden to register with Injector.
      `);
    }
    const requiredMethods = ['load', 'createTransformer', 'get', 'register'];
    if (!requiredMethods.every(method => typeof value[method] === 'function')) {
      throw new Error(`
      Tried to register service ${key} that is not a valid object, Injector requires an object
      which contains the following methods: ${requiredMethods.join(', ')}
      `);
    }
    this.services[key] = value;
    this[key] = value;
  },
  load() {
    if (this.initialised) {
      throw new Error('Cannot mutate DI container after it has been initialised');
    }
    Object.values(this.services).forEach(service => service.load());
    this.initialised = true;
    if (this.onInit) {
      this.onInit();
    }
    this.callbacks.forEach(callback => {
      callback();
    });
    this.callbacks = [];
  },
  transform(name, callback, priorities = {}) {
    if (this.initialised) {
      throw new Error('Cannot mutate DI container after it has been initialised');
    }
    const updater = Object.entries(this.services).reduce((updateContainer, [serviceName, service]) => ({
      ...updateContainer,
      [serviceName]: service.createTransformer(name, priorities)
    }), {});
    callback(updater);
  },
  ready(callback) {
    if (typeof callback !== 'function') {
      throw new Error('Callback provided is not a function');
    }
    if (this.initialised) {
      callback();
      return;
    }
    this.callbacks = [...this.callbacks, callback];
  },
  init(callback) {
    if (typeof callback !== 'function') {
      throw new Error('Callback provided is not a function');
    }
    if (this.initialised) {
      throw new Error('Tried to add an init() callback after Injector was initialised');
    }
    this.onInit = callback;
  }
});
var _default = exports["default"] = buildInjectorContainer;

/***/ }),

/***/ "./client/src/lib/dependency-injection/buildReducerContainer.js":
/*!**********************************************************************!*\
  !*** ./client/src/lib/dependency-injection/buildReducerContainer.js ***!
  \**********************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _buildBaseContainer = _interopRequireDefault(__webpack_require__(/*! ./buildBaseContainer */ "./client/src/lib/dependency-injection/buildBaseContainer.js"));
var _MiddlewareRegistry = _interopRequireDefault(__webpack_require__(/*! ./MiddlewareRegistry */ "./client/src/lib/dependency-injection/MiddlewareRegistry.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const buildReducerContainer = (base = (0, _buildBaseContainer.default)()) => ({
  ...base,
  store: null,
  setStore(store) {
    this.store = store;
  },
  customise(meta, key, factory) {
    this.isProtected();
    let registry = this.middlewareRegistries[key];
    if (!registry) {
      registry = new _MiddlewareRegistry.default();
      this.middlewareRegistries = {
        ...this.middlewareRegistries,
        [key]: registry
      };
    }
    const enhancedFactory = service => {
      const getState = this.store && this.store.getState;
      return factory(service)(getState);
    };
    registry.add(meta, enhancedFactory);
  },
  getAll() {
    const newFactories = this.initialised ? Object.entries(this.factories).reduce((prev, [key, factory]) => ({
      ...prev,
      [key]: factory()
    }), {}) : Object.entries(this.services).reduce((prev, [key, service]) => ({
      ...prev,
      [key]: service
    }), {});
    return newFactories;
  }
});
var _default = exports["default"] = buildReducerContainer;

/***/ }),

/***/ "./client/src/lib/dependency-injection/inject.js":
/*!*******************************************************!*\
  !*** ./client/src/lib/dependency-injection/inject.js ***!
  \*******************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _injectorContext = _interopRequireDefault(__webpack_require__(/*! ./injectorContext */ "./client/src/lib/dependency-injection/injectorContext.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const defaultContext = (props, injectorContext) => injectorContext;
const inject = (dependencies, mapDependenciesToProps, getContext = defaultContext) => InjectingComponent => {
  if (dependencies && !Array.isArray(dependencies)) {
    throw new Error(`
      withInjector() passed an argument for dependencies that is ${typeof deps}.
      Must be an array of named dependencies.
    `);
  }
  if (mapDependenciesToProps && typeof mapDependenciesToProps !== 'function') {
    throw new Error(`
      Second parameter of inject() [mapDependenciesToProps] must be a function, taking the resolved
      dependencies as enumerated arguments, and returning a map of prop names to dependencies.
    `);
  }
  if (typeof getContext !== 'function') {
    throw new Error(`
      Third parameter of inject() [getContext] must be a function, taking the component's props
      and current inject context as parameters, and returning a string representing the Injector
      context to use throughout the component.
    `);
  }
  class Injector extends _react.Component {
    constructor(props, context) {
      super(props, context);
      this.state = {
        context: getContext(props, context.injector.context)
      };
    }
    getChildContext() {
      return {
        injector: {
          ...this.context.injector,
          context: this.state.context
        }
      };
    }
    static getDerivedStateFromProps(props, state) {
      const newContext = getContext(props, state.context);
      if (newContext !== state.context) {
        return {
          context: newContext
        };
      }
      return null;
    }
    render() {
      let props = {};
      if (dependencies) {
        const {
          get
        } = this.context.injector;
        const resolved = dependencies.map(dep => get(dep, this.state.context));
        if (mapDependenciesToProps) {
          props = mapDependenciesToProps(...resolved);
        } else {
          dependencies.forEach((dep, index) => {
            props[dep] = resolved[index];
          });
        }
        if (!props || typeof props !== 'object') {
          throw new Error(`
            mapDepedenciesToProps parameter passed to inject()
            should return an object that maps prop names to dependencies
          `);
        }
      }
      const newProps = {
        ...props,
        ...this.props
      };
      return _react.default.createElement(InjectingComponent, newProps);
    }
  }
  Injector.contextTypes = _injectorContext.default;
  Injector.childContextTypes = _injectorContext.default;
  return Injector;
};
var _default = exports["default"] = inject;

/***/ }),

/***/ "./client/src/lib/dependency-injection/injectorContext.js":
/*!****************************************************************!*\
  !*** ./client/src/lib/dependency-injection/injectorContext.js ***!
  \****************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _propTypes = _interopRequireDefault(__webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
var _default = exports["default"] = {
  injector: _propTypes.default.shape({
    get: _propTypes.default.func,
    context: _propTypes.default.string,
    validate: _propTypes.default.func
  })
};

/***/ }),

/***/ "./client/src/lib/dependency-injection/loadComponent.js":
/*!**************************************************************!*\
  !*** ./client/src/lib/dependency-injection/loadComponent.js ***!
  \**************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _reactRedux = __webpack_require__(/*! react-redux */ "./node_modules/react-redux/dist/cjs/index.js");
var _NotFoundComponent = _interopRequireDefault(__webpack_require__(/*! components/NotFoundComponent/NotFoundComponent */ "./client/src/components/NotFoundComponent/NotFoundComponent.js"));
var _provideInjector = _interopRequireDefault(__webpack_require__(/*! ./provideInjector */ "./client/src/lib/dependency-injection/provideInjector.js"));
var _withInjector = _interopRequireDefault(__webpack_require__(/*! ./withInjector */ "./client/src/lib/dependency-injection/withInjector.js"));
var _Container = _interopRequireDefault(__webpack_require__(/*! ./Container */ "./client/src/lib/dependency-injection/Container.js"));
var _injectorContext = _interopRequireDefault(__webpack_require__(/*! ./injectorContext */ "./client/src/lib/dependency-injection/injectorContext.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const loadComponent = (targetName, context = {}, overrideInjector) => {
  class LegacyLoader extends _react.Component {
    constructor(props) {
      super(props);
      this.state = {
        target: null,
        error: false
      };
    }
    getChildContext() {
      const injectorContext = context && context.context;
      if (!injectorContext) {
        return this.context;
      }
      return {
        injector: {
          ...this.context.injector,
          context: injectorContext
        }
      };
    }
    componentDidMount() {
      _Container.default.ready(() => {
        if (typeof targetName === 'string') {
          let error = true;
          let target = null;
          try {
            target = this.context.injector.get(targetName, context && context.context);
            error = false;
          } catch (e) {
            this.setState({
              target,
              error
            });
            throw e;
          }
          this.setState({
            target,
            error
          });
          return;
        }
        this.setState({
          target: targetName
        });
      });
    }
    render() {
      const Target = this.state.target;
      if (this.state.error) {
        let NotFound = _NotFoundComponent.default;
        try {
          NotFound = this.context.injector.get('NotFoundComponent');
        } catch (e) {}
        return _react.default.createElement(NotFound, _extends({}, this.props, {
          itemName: targetName
        }));
      }
      if (Target) {
        if (context) {
          const fullContext = {
            ...window.ss,
            ...context
          };
          const {
            store
          } = fullContext;
          return _react.default.createElement(_reactRedux.Provider, {
            store: store
          }, _react.default.createElement(Target, this.props));
        }
        return _react.default.createElement(Target, this.props);
      }
      return null;
    }
  }
  LegacyLoader.childContextTypes = _injectorContext.default;
  const contextInjector = overrideInjector || _provideInjector.default;
  return contextInjector((0, _withInjector.default)(LegacyLoader));
};
var _default = exports["default"] = loadComponent;

/***/ }),

/***/ "./client/src/lib/dependency-injection/provideContext.js":
/*!***************************************************************!*\
  !*** ./client/src/lib/dependency-injection/provideContext.js ***!
  \***************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _injectorContext = _interopRequireDefault(__webpack_require__(/*! ./injectorContext */ "./client/src/lib/dependency-injection/injectorContext.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
const provideContext = context => ContextualComponent => {
  class ContextProvider extends _react.Component {
    getChildContext() {
      return {
        injector: {
          ...this.context.injector,
          context
        }
      };
    }
    render() {
      return _react.default.createElement(ContextualComponent, this.props);
    }
  }
  ContextProvider.contextTypes = _injectorContext.default;
  ContextProvider.childContextTypes = _injectorContext.default;
  return ContextProvider;
};
var _default = exports["default"] = provideContext;

/***/ }),

/***/ "./client/src/lib/dependency-injection/provideInjector.js":
/*!****************************************************************!*\
  !*** ./client/src/lib/dependency-injection/provideInjector.js ***!
  \****************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _react = _interopRequireWildcard(__webpack_require__(/*! react */ "./node_modules/react/index.js"));
var _Container = _interopRequireDefault(__webpack_require__(/*! ./Container */ "./client/src/lib/dependency-injection/Container.js"));
var _injectorContext = _interopRequireDefault(__webpack_require__(/*! ./injectorContext */ "./client/src/lib/dependency-injection/injectorContext.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function provideInjector(Injectable, injectorContainer = _Container.default) {
  class InjectorProvider extends _react.Component {
    getChildContext() {
      const {
        component,
        form
      } = injectorContainer;
      return {
        injector: {
          get: component.get.bind(component),
          validate: form.getValidation.bind(form)
        }
      };
    }
    render() {
      return _react.default.createElement(Injectable, this.props);
    }
  }
  InjectorProvider.childContextTypes = _injectorContext.default;
  return InjectorProvider;
}
var _default = exports["default"] = provideInjector;

/***/ }),

/***/ "./client/src/lib/dependency-injection/withInjector.js":
/*!*************************************************************!*\
  !*** ./client/src/lib/dependency-injection/withInjector.js ***!
  \*************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _injectorContext = _interopRequireDefault(__webpack_require__(/*! ./injectorContext */ "./client/src/lib/dependency-injection/injectorContext.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const withInjector = Component => {
  Component.contextTypes = {
    ...(Component.contextTypes || {}),
    ..._injectorContext.default
  };
  Component.displayName = `withInjector(
    ${Component.displayName || Component.name || 'Component'}
  )`;
  return Component;
};
var _default = exports["default"] = withInjector;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/getFormState.js":
/*!******************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/getFormState.js ***!
  \******************************************************************************************************/
/***/ (function(__unused_webpack_module, exports) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = getFormState;
function getFormState(state) {
  const formState = state.form && state.form.formState;
  return formState || {};
}

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/schemaFieldValues.js":
/*!***********************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/schemaFieldValues.js ***!
  \***********************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = schemaFieldValues;
exports.findField = findField;
exports.schemaMerge = schemaMerge;
var _merge = _interopRequireDefault(__webpack_require__(/*! merge */ "./node_modules/merge/lib/src/index.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function schemaMerge(schema, state) {
  if (typeof state === 'undefined') {
    return schema;
  }
  return _merge.default.recursive(true, schema, state);
}
function findField(fields, name) {
  if (!fields) {
    return null;
  }
  return fields.reduce((prev, field) => {
    if (prev) {
      return prev;
    }
    return findField(field.children, name);
  }, fields.find(field => field.name === name || field.name === `${name}[]`));
}
function schemaFieldValues(schema, state) {
  if (!state) {
    return {};
  }
  return state.fields.reduce((prev, curr) => {
    const match = findField(schema.fields, curr.name);
    if (!match) {
      return prev;
    }
    if (match.type === 'Structural' || match.readOnly === true) {
      return prev;
    }
    return Object.assign({}, prev, {
      [curr.name]: curr.value
    });
  }, {});
}

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/records/RecordsActionTypes.js":
/*!**********************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/records/RecordsActionTypes.js ***!
  \**********************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _default = exports["default"] = {
  FETCH_RECORDS_REQUEST: 'FETCH_RECORDS_REQUEST',
  FETCH_RECORDS_FAILURE: 'FETCH_RECORDS_FAILURE',
  FETCH_RECORDS_SUCCESS: 'FETCH_RECORDS_SUCCESS',
  FETCH_RECORD_REQUEST: 'FETCH_RECORD_REQUEST',
  FETCH_RECORD_FAILURE: 'FETCH_RECORD_FAILURE',
  FETCH_RECORD_SUCCESS: 'FETCH_RECORD_SUCCESS',
  DELETE_RECORD_REQUEST: 'DELETE_RECORD_REQUEST',
  DELETE_RECORD_FAILURE: 'DELETE_RECORD_FAILURE',
  DELETE_RECORD_SUCCESS: 'DELETE_RECORD_SUCCESS'
};

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/records/RecordsActions.js":
/*!******************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/records/RecordsActions.js ***!
  \******************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.deleteRecord = deleteRecord;
exports.fetchRecord = fetchRecord;
exports.fetchRecords = fetchRecords;
var _Backend = _interopRequireDefault(__webpack_require__(/*! lib/Backend */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/lib/Backend.js"));
var _RecordsActionTypes = _interopRequireDefault(__webpack_require__(/*! ./RecordsActionTypes */ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/records/RecordsActionTypes.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function populate(template, params) {
  return Object.keys(params).reduce((result, name) => result.replace(`:${name}`, params[name]), template);
}
function fetchRecords(recordType, method, url) {
  const payload = {
    recordType
  };
  const headers = {
    Accept: 'application/json'
  };
  const methodToLowerCase = method.toLowerCase();
  return dispatch => {
    dispatch({
      type: _RecordsActionTypes.default.FETCH_RECORDS_REQUEST,
      payload
    });
    const args = methodToLowerCase === 'get' ? [populate(url, payload), headers] : [populate(url, payload), {}, headers];
    return _Backend.default[methodToLowerCase](...args).then(response => response.json()).then(json => {
      dispatch({
        type: _RecordsActionTypes.default.FETCH_RECORDS_SUCCESS,
        payload: {
          recordType,
          data: json
        }
      });
    }).catch(err => {
      dispatch({
        type: _RecordsActionTypes.default.FETCH_RECORDS_FAILURE,
        payload: {
          error: err,
          recordType
        }
      });
      throw err;
    });
  };
}
function fetchRecord(recordType, method, url) {
  const payload = {
    recordType
  };
  const headers = {
    Accept: 'application/json'
  };
  const methodToLowerCase = method.toLowerCase();
  return dispatch => {
    dispatch({
      type: _RecordsActionTypes.default.FETCH_RECORD_REQUEST,
      payload
    });
    const args = methodToLowerCase === 'get' ? [populate(url, payload), headers] : [populate(url, payload), {}, headers];
    return _Backend.default[methodToLowerCase](...args).then(response => response.json()).then(json => {
      dispatch({
        type: _RecordsActionTypes.default.FETCH_RECORD_SUCCESS,
        payload: {
          recordType,
          data: json
        }
      });
    }).catch(err => {
      dispatch({
        type: _RecordsActionTypes.default.FETCH_RECORD_FAILURE,
        payload: {
          error: err,
          recordType
        }
      });
      throw err;
    });
  };
}
function deleteRecord(recordType, id, method, url, headers = {}) {
  const payload = {
    recordType,
    id
  };
  const methodToLowerCase = method.toLowerCase();
  const args = methodToLowerCase === 'get' ? [populate(url, payload), headers] : [populate(url, payload), {}, headers];
  return dispatch => {
    dispatch({
      type: _RecordsActionTypes.default.DELETE_RECORD_REQUEST,
      payload
    });
    return _Backend.default[methodToLowerCase](...args).then(() => {
      dispatch({
        type: _RecordsActionTypes.default.DELETE_RECORD_SUCCESS,
        payload: {
          recordType,
          id
        }
      });
    }).catch(err => {
      dispatch({
        type: _RecordsActionTypes.default.DELETE_RECORD_FAILURE,
        payload: {
          error: err,
          recordType,
          id
        }
      });
      throw err;
    });
  };
}

/***/ }),

/***/ "./client/src/state/schema/SchemaActionTypes.js":
/*!******************************************************!*\
  !*** ./client/src/state/schema/SchemaActionTypes.js ***!
  \******************************************************/
/***/ (function(__unused_webpack_module, exports) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
const ACTION_TYPES = {
  SET_SCHEMA: 'SET_SCHEMA',
  SET_SCHEMA_STATE_OVERRIDES: 'SET_SCHEMA_STATE_OVERRIDES',
  SET_SCHEMA_LOADING: 'SET_SCHEMA_LOADING'
};
var _default = exports["default"] = ACTION_TYPES;

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/schema/SchemaActions.js":
/*!****************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/schema/SchemaActions.js ***!
  \****************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.setSchema = setSchema;
exports.setSchemaLoading = setSchemaLoading;
exports.setSchemaStateOverrides = setSchemaStateOverrides;
var _SchemaActionTypes = _interopRequireDefault(__webpack_require__(/*! ./SchemaActionTypes */ "./client/src/state/schema/SchemaActionTypes.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function setSchema(id, schema = {}, name) {
  return {
    type: _SchemaActionTypes.default.SET_SCHEMA,
    payload: {
      ...schema,
      id,
      name
    }
  };
}
function setSchemaStateOverrides(id, stateOverride) {
  return {
    type: _SchemaActionTypes.default.SET_SCHEMA_STATE_OVERRIDES,
    payload: {
      id,
      stateOverride
    }
  };
}
function setSchemaLoading(id, loading) {
  return {
    type: _SchemaActionTypes.default.SET_SCHEMA_LOADING,
    payload: {
      id,
      loading
    }
  };
}

/***/ }),

/***/ "./client/src/state/tabs/TabsActionTypes.js":
/*!**************************************************!*\
  !*** ./client/src/state/tabs/TabsActionTypes.js ***!
  \**************************************************/
/***/ (function(__unused_webpack_module, exports) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _default = exports["default"] = {
  TABS_ACTIVATE_TAB: 'TABS_ACTIVATE_TAB'
};

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/tabs/TabsActions.js":
/*!************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/tabs/TabsActions.js ***!
  \************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.activateTab = activateTab;
var _TabsActionTypes = _interopRequireDefault(__webpack_require__(/*! ./TabsActionTypes */ "./client/src/state/tabs/TabsActionTypes.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function activateTab(fieldId, tab) {
  return {
    type: _TabsActionTypes.default.TABS_ACTIVATE_TAB,
    payload: {
      fieldId,
      tab
    }
  };
}

/***/ }),

/***/ "./client/src/state/toasts/ToastConstants.js":
/*!***************************************************!*\
  !*** ./client/src/state/toasts/ToastConstants.js ***!
  \***************************************************/
/***/ (function(__unused_webpack_module, exports) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.STAY_TIME = exports.FADEOUT_TIME = void 0;
const STAY_TIME = exports.STAY_TIME = 6000;
const FADEOUT_TIME = exports.FADEOUT_TIME = 1200;

/***/ }),

/***/ "./client/src/state/toasts/ToastsActionTypes.js":
/*!******************************************************!*\
  !*** ./client/src/state/toasts/ToastsActionTypes.js ***!
  \******************************************************/
/***/ (function(__unused_webpack_module, exports) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _default = exports["default"] = {
  DISPLAY: 'DISPLAY_TOAST',
  DISMISS: 'DISMISS_TOAST',
  REMOVE: 'REMOVE_TOAST',
  PAUSE: 'PAUSE_TOAST',
  RESUME: 'RESUME_TOAST'
};

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/toasts/ToastsActions.js":
/*!****************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/toasts/ToastsActions.js ***!
  \****************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.dismiss = dismiss;
exports.display = display;
exports.error = error;
exports.info = info;
exports.pause = pause;
exports.resume = resume;
exports.success = success;
exports.warning = warning;
var _uuid = __webpack_require__(/*! uuid */ "./node_modules/uuid/dist/cjs-browser/index.js");
var _ToastsActionTypes = _interopRequireDefault(__webpack_require__(/*! ./ToastsActionTypes */ "./client/src/state/toasts/ToastsActionTypes.js"));
var _ToastConstants = __webpack_require__(/*! ./ToastConstants */ "./client/src/state/toasts/ToastConstants.js");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const defaultOptions = {
  text: '',
  stay: false,
  type: 'notice'
};
function dismiss(id) {
  return dispatch => {
    dispatch({
      type: _ToastsActionTypes.default.DISMISS,
      payload: {
        id
      }
    });
    setTimeout(() => dispatch({
      type: _ToastsActionTypes.default.REMOVE,
      payload: {
        id
      }
    }), _ToastConstants.FADEOUT_TIME);
  };
}
function display(options) {
  const id = `toast-${(0, _uuid.v4)()}`;
  return dispatch => {
    const dismissCallback = () => dismiss(id)(dispatch);
    const payload = {
      id,
      dismissCallback,
      ...defaultOptions,
      ...options
    };
    dispatch({
      type: _ToastsActionTypes.default.DISPLAY,
      payload
    });
  };
}
function success(text) {
  return display({
    text,
    type: 'success'
  });
}
function error(text) {
  return display({
    text,
    type: 'error',
    stay: true
  });
}
function warning(text) {
  return display({
    text,
    type: 'warning',
    stay: true
  });
}
function info(text) {
  return display({
    text
  });
}
function pause() {
  return {
    type: _ToastsActionTypes.default.PAUSE
  };
}
function resume() {
  return {
    type: _ToastsActionTypes.default.RESUME
  };
}

/***/ }),

/***/ "./client/src/state/treeDropdownField/TreeDropdownFieldActionTypes.js":
/*!****************************************************************************!*\
  !*** ./client/src/state/treeDropdownField/TreeDropdownFieldActionTypes.js ***!
  \****************************************************************************/
/***/ (function(__unused_webpack_module, exports) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _default = exports["default"] = {
  TREEFIELD_SET_VISIBLE: 'TREEDROPDOWNFIELD_SET_VISIBLE',
  TREEFIELD_UPDATED_TREE: 'TREEDROPDOWNFIELD_UPDATED_TREE',
  TREEFIELD_UPDATING_TREE: 'TREEDROPDOWNFIELD_UPDATING_TREE',
  TREEFIELD_UPDATE_FAILED: 'TREEFIELD_UPDATE_FAILED',
  TREEFIELD_SET_SEARCH: 'TREEFIELD_SET_SEARCH',
  TREEFIELD_ADD_SELECTED_VALUES: 'TREEFIELD_ADD_SELECTED_VALUES'
};

/***/ }),

/***/ "./client/src/state/treeDropdownField/TreeDropdownFieldActions.js":
/*!************************************************************************!*\
  !*** ./client/src/state/treeDropdownField/TreeDropdownFieldActions.js ***!
  \************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.addSelectedValues = addSelectedValues;
exports.beginTreeUpdating = beginTreeUpdating;
exports.setSearch = setSearch;
exports.setVisible = setVisible;
exports.updateTree = updateTree;
exports.updateTreeFailed = updateTreeFailed;
var _TreeDropdownFieldActionTypes = _interopRequireDefault(__webpack_require__(/*! ./TreeDropdownFieldActionTypes */ "./client/src/state/treeDropdownField/TreeDropdownFieldActionTypes.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function setVisible(fieldId, path) {
  return {
    type: _TreeDropdownFieldActionTypes.default.TREEFIELD_SET_VISIBLE,
    payload: {
      fieldId,
      path
    }
  };
}
function beginTreeUpdating(fieldId, path) {
  return {
    type: _TreeDropdownFieldActionTypes.default.TREEFIELD_UPDATING_TREE,
    payload: {
      fieldId,
      path
    }
  };
}
function updateTree(fieldId, path, tree) {
  return {
    type: _TreeDropdownFieldActionTypes.default.TREEFIELD_UPDATED_TREE,
    payload: {
      fieldId,
      path,
      tree
    }
  };
}
function updateTreeFailed(fieldId, path) {
  return {
    type: _TreeDropdownFieldActionTypes.default.TREEFIELD_UPDATE_FAILED,
    payload: {
      fieldId,
      path
    }
  };
}
function setSearch(fieldId, search) {
  return {
    type: _TreeDropdownFieldActionTypes.default.TREEFIELD_SET_SEARCH,
    payload: {
      fieldId,
      search
    }
  };
}
function addSelectedValues(fieldId, values) {
  return {
    type: _TreeDropdownFieldActionTypes.default.TREEFIELD_ADD_SELECTED_VALUES,
    payload: {
      fieldId,
      values
    }
  };
}

/***/ }),

/***/ "./client/src/state/usedOn/usedOnActions.js":
/*!**************************************************!*\
  !*** ./client/src/state/usedOn/usedOnActions.js ***!
  \**************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.loadUsedOn = loadUsedOn;
exports.loadUsedOnFailed = loadUsedOnFailed;
exports.saveUsedOn = saveUsedOn;
var _i18n = _interopRequireDefault(__webpack_require__(/*! i18n */ "i18n"));
var _isomorphicFetch = _interopRequireDefault(__webpack_require__(/*! isomorphic-fetch */ "./node_modules/isomorphic-fetch/fetch-npm-browserify.js"));
var _usedOnTypes = _interopRequireDefault(__webpack_require__(/*! ./usedOnTypes */ "./client/src/state/usedOn/usedOnTypes.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function saveUsedOn(identifier, usedOn) {
  return {
    type: _usedOnTypes.default.SAVE_USED_ON,
    payload: {
      identifier,
      usedOn
    }
  };
}
function loadUsedOnFailed(identifier, error) {
  return {
    type: _usedOnTypes.default.LOAD_USED_ON_FAILED,
    payload: {
      identifier,
      error: error.message
    }
  };
}
function loadUsedOn(identifier, method, url) {
  const settings = {
    method,
    headers: {
      Accept: 'application/json'
    },
    credentials: 'same-origin'
  };
  return dispatch => {
    if (!identifier || !method || !url) {
      const message = _i18n.default._t('Admin.NOT_AVAILABLE_USED_DATA', 'The usage data is currently unavailable.');
      return Promise.resolve(dispatch(loadUsedOnFailed(identifier, message)));
    }
    dispatch({
      type: _usedOnTypes.default.LOAD_USED_ON,
      payload: {
        identifier
      }
    });
    return (0, _isomorphicFetch.default)(url, settings).then(response => response.json()).then(usedOn => {
      dispatch(saveUsedOn(identifier, usedOn));
    }).catch(error => {
      dispatch(loadUsedOnFailed(identifier, error));
    });
  };
}

/***/ }),

/***/ "./client/src/state/usedOn/usedOnTypes.js":
/*!************************************************!*\
  !*** ./client/src/state/usedOn/usedOnTypes.js ***!
  \************************************************/
/***/ (function(__unused_webpack_module, exports) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
const ACTION_TYPES = {
  LOAD_USED_ON: 'LOAD_USED_ON',
  SAVE_USED_ON: 'SAVE_USED_ON',
  LOAD_USED_ON_FAILED: 'LOAD_USED_ON_FAILED'
};
var _default = exports["default"] = ACTION_TYPES;

/***/ }),

/***/ "./client/src/state/viewMode/ViewModeActionTypes.js":
/*!**********************************************************!*\
  !*** ./client/src/state/viewMode/ViewModeActionTypes.js ***!
  \**********************************************************/
/***/ (function(__unused_webpack_module, exports) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports["default"] = void 0;
var _default = exports["default"] = {
  SELECT_EDIT: 'SELECT_EDIT',
  SELECT_PREVIEW: 'SELECT_PREVIEW',
  SELECT_SPLIT: 'SELECT_SPLIT',
  SPLIT_AVAILABLE: 'SPLIT_AVAILABLE'
};

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/viewMode/ViewModeActions.js":
/*!********************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/viewMode/ViewModeActions.js ***!
  \********************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports, __webpack_require__) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.enableOrDisableSplitMode = enableOrDisableSplitMode;
exports.selectEditMode = selectEditMode;
exports.selectPreviewMode = selectPreviewMode;
exports.selectSplitMode = selectSplitMode;
var _ViewModeActionTypes = _interopRequireDefault(__webpack_require__(/*! ./ViewModeActionTypes */ "./client/src/state/viewMode/ViewModeActionTypes.js"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function selectEditMode() {
  return {
    type: _ViewModeActionTypes.default.SELECT_EDIT
  };
}
function selectPreviewMode() {
  return {
    type: _ViewModeActionTypes.default.SELECT_PREVIEW
  };
}
function selectSplitMode() {
  return {
    type: _ViewModeActionTypes.default.SELECT_SPLIT
  };
}
function enableOrDisableSplitMode(panelWidth) {
  return {
    type: _ViewModeActionTypes.default.SPLIT_AVAILABLE,
    payload: {
      panelWidth
    }
  };
}

/***/ }),

/***/ "./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/viewMode/ViewModeStates.js":
/*!*******************************************************************************************************************!*\
  !*** ./node_modules/babel-loader/lib/index.js??ruleSet[1].rules[0]!./client/src/state/viewMode/ViewModeStates.js ***!
  \*******************************************************************************************************************/
/***/ (function(__unused_webpack_module, exports) {



Object.defineProperty(exports, "__esModule", ({
  value: true
}));
exports.VIEW_MODE_STATES = void 0;
const VIEW_MODE_STATES = exports.VIEW_MODE_STATES = {
  EDIT: 'edit',
  PREVIEW: 'preview',
  SPLIT: 'split'
};

/***/ }),

/***/ "i18n":
/*!***********************!*\
  !*** external "i18n" ***!
  \***********************/
/***/ (function(module) {

module.exports = i18n;

/***/ })

},
/******/ function(__webpack_require__) { // webpackRuntimeModules
/******/ var __webpack_exec__ = function(moduleId) { return __webpack_require__(__webpack_require__.s = moduleId); }
/******/ var __webpack_exports__ = (__webpack_exec__("./client/src/bundles/shell.js"));
/******/ }
]);
//# sourceMappingURL=shell.js.map