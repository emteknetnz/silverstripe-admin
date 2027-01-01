/** One action of a record screen */
export type RecordScreenAction = {
  name: string;
  label: string;
  onClick: () => void | Promise<void>;
  disabled?: boolean;
  /** `major` when not given */
  group?: 'major' | 'more';
};

/** The validator of the extension points that change the actions of a record screen */
export const isRecordScreenActions = (value: unknown): value is RecordScreenAction[] =>
  Array.isArray(value) &&
  value.every(
    (action: unknown) =>
      typeof action === 'object' &&
      action !== null &&
      'name' in action &&
      typeof action.name === 'string' &&
      'label' in action &&
      typeof action.label === 'string' &&
      'onClick' in action &&
      typeof action.onClick === 'function',
  );
