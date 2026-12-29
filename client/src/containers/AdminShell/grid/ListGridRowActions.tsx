import type { LightItem } from '../../../contract/types';
import { applyExtensions, useExtensions } from '../../../lib/modules/extensions';
import { settleAction, type ListContext } from './ListContext';

export const isRowActions = (value: unknown): value is RowAction[] =>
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

const isDangerous = (name: string) => name === 'delete' || name === 'confirm';

export type RowAction = {
  name: string;
  label: string;
  onClick: () => void | Promise<void | false>;
  disabled?: boolean;
};

export type ListGridRowActionsProps = {
  item: LightItem;
  actions: RowAction[];
  context: ListContext;
  /** True while the in-row delete confirm shows, which no extension changes */
  isConfirming: boolean;
  registerButton: (key: string, element: HTMLButtonElement | null) => void;
};

/** The actions cell of one row: the core actions run through the row's own extensions */
export const ListGridRowActions = ({
  item,
  actions,
  context,
  isConfirming,
  registerButton,
}: ListGridRowActionsProps) => {
  const extensions = useExtensions(item.meta.extensions ?? []);
  if (!isConfirming && extensions === null) {
    return null;
  }
  const shown =
    isConfirming || extensions === null
      ? actions
      : applyExtensions(extensions, 'updateListRowActions', actions, [item, context], isRowActions);
  return (
    <>
      {shown.map((action) => (
        <button
          key={action.name}
          type="button"
          className={`btn btn-sm ${isDangerous(action.name) ? 'btn-outline-danger' : 'btn-secondary'}`}
          ref={(element) => registerButton(`${item.ID}:${action.name}`, element)}
          onClick={() => void settleAction(action.onClick(), context)}
          disabled={action.disabled}
        >
          {action.label}
        </button>
      ))}
    </>
  );
};
