// Components that need a Redux store, which the shell does not have
const STORE_COMPONENTS = ['TreeDropdownField', 'GridField', 'SearchableDropdownField', 'ListboxField', 'PopoverField'];

const isStructural = (field) => Array.isArray(field.children) && field.children.length > 0;

/**
 * Merges the state of each field into its schema entry. Field IDs are unique, so each field has one state entry.
 */
const normaliseFields = (fields = [], stateFields = []) => fields.map((field) => {
  const entry = (stateFields || []).find(({ id }) => id === field.id);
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
