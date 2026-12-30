/** True when two form values hold the same content, so an object value need not be the same object */
export const isSameContent = (first: unknown, second: unknown): boolean => {
  if (Object.is(first, second)) {
    return true;
  }
  if (
    typeof first !== 'object' ||
    typeof second !== 'object' ||
    first === null ||
    second === null ||
    Array.isArray(first) !== Array.isArray(second)
  ) {
    return false;
  }
  const entries = Object.entries(first);
  const other = new Map(Object.entries(second));
  return (
    entries.length === other.size &&
    entries.every(([key, value]) => other.has(key) && isSameContent(value, other.get(key)))
  );
};

/** A copy of the arrays and plain objects of a form value, which a library may change in place */
export const copyContent = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(copyContent);
  }
  if (
    typeof value !== 'object' ||
    value === null ||
    Object.getPrototypeOf(value) !== Object.prototype
  ) {
    return value;
  }
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, copyContent(item)]));
};

/** The entries of `values` that hold other content than `sent` has for the same name */
export const pickChanged = (
  values: Record<string, unknown>,
  sent: Record<string, unknown>,
): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(values).filter(
      ([name, value]) => name in sent && !isSameContent(value, sent[name]),
    ),
  );
