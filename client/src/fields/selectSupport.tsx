import { useMemo } from 'react';
import type { ComponentType } from 'react';
import { components } from 'react-select';
import type { CSSObjectWithLabel, InputProps } from 'react-select';

export const isRecord = (item: unknown): item is Record<string, unknown> =>
  typeof item === 'object' && item !== null;

export type PickerOption = { ID: number; Title: string; text?: string };

export const isPickerOption = (item: unknown): item is PickerOption =>
  isRecord(item) && typeof item.ID === 'number' && typeof item.Title === 'string';

/** The chosen IDs in a picker's value, which is one ID, or a list of them when `multiple` */
export const readIds = (value: unknown, multiple: boolean): number[] => {
  const items = multiple ? value : [value];
  return Array.isArray(items)
    ? items.filter((item): item is number => typeof item === 'number' && item > 0)
    : [];
};

/** The class prefix of every `react-select` field, styled by `PickerField.css` */
export const SELECT_CLASS_PREFIX = 'picker-field';

// react-select hides the input of a disabled select, which takes the read-only field out of the accessibility tree,
// and sets pointer-events: none on it, which PickerField.css sets instead
export const keepInputStyles = {
  input: (base: CSSObjectWithLabel): CSSObjectWithLabel => ({ ...base, visibility: 'visible' }),
  container: (base: CSSObjectWithLabel): CSSObjectWithLabel => ({ ...base, pointerEvents: 'auto' }),
};

/** An `Input` component for react-select that carries the field's `describedBy` */
export const useDescribedInput = <Option, IsMulti extends boolean>(
  describedBy: string | undefined,
): ComponentType<InputProps<Option, IsMulti>> =>
  // react-select sets its own aria-describedby on the input, so the field's replaces it
  useMemo(() => {
    const DescribedInput = (props: InputProps<Option, IsMulti>) => (
      <components.Input {...props} aria-describedby={describedBy} />
    );
    return DescribedInput;
  }, [describedBy]);
