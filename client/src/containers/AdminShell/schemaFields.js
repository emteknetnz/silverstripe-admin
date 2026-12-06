// Components that need a Redux store, which the shell does not have
const STORE_COMPONENTS = ['TreeDropdownField', 'GridField', 'SearchableDropdownField', 'ListboxField', 'PopoverField'];

const isStructural = (field) => Array.isArray(field.children) && field.children.length > 0;

/**
 * Merges the state of each field into its schema entry. The state can list a composite and its data
 * field under one ID: the composite takes the first entry and the data field the last.
 */
const normaliseFields = (fields = [], stateFields = []) => fields.map((field) => {
  const entries = (stateFields || []).filter((entry) => entry.id === field.id);
  const entry = isStructural(field) ? entries[0] : entries[entries.length - 1];
  const merged = { ...field };
  if (entry) {
    merged.value = entry.value;
    merged.message = entry.message;
    merged.data = { ...(field.data || {}), ...(entry.data || {}) };
  }
  if (isStructural(field)) {
    merged.children = normaliseFields(field.children, stateFields);
  }
  return merged;
});

const flattenLeaves = (fields) => fields.reduce(
  (leaves, field) => (isStructural(field) ? [...leaves, ...flattenLeaves(field.children)] : [...leaves, field]),
  []
);

/**
 * Field name to value, for each leaf field that has a state entry
 */
const buildDefaultValues = (fields) => flattenLeaves(fields)
  .filter((field) => field.name && typeof field.value !== 'undefined')
  .reduce((values, field) => ({ ...values, [field.name]: field.value === null ? '' : field.value }), {});

const isStoreComponent = (name) => STORE_COMPONENTS.includes(name);

export { normaliseFields, buildDefaultValues, flattenLeaves, isStructural, isStoreComponent };
