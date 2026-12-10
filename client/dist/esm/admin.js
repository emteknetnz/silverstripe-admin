/* empty css                */
const { callApi, ApiError } = window.ss.shell.api;
const {
  useQuery,
  useQueryClient,
  useFormState,
  useField,
  useFieldValue
} = window.ss.shell.hooks;
const {
  SchemaForm,
  RhfAdapter,
  ErrorList,
  RelationRows,
  RelationGrid,
  UnsupportedField
} = window.ss.shell.components;
const {
  fieldHolder,
  normaliseFields,
  buildDefaultValues,
  lazyComponent,
  injector
} = window.ss.shell.lib;
const resolveComponent = (className) => {
  const registry = JSON.parse(document.getElementById("ss-boot").textContent).registry || {};
  return registry[className] ? window.ss.shell.lib.lazyComponent(registry[className]) : null;
};
export {
  ApiError,
  ErrorList,
  RelationGrid,
  RelationRows,
  RhfAdapter,
  SchemaForm,
  UnsupportedField,
  buildDefaultValues,
  callApi,
  fieldHolder,
  injector,
  lazyComponent,
  normaliseFields,
  resolveComponent,
  useField,
  useFieldValue,
  useFormState,
  useQuery,
  useQueryClient
};
