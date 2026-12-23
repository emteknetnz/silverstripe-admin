import type { LightItem } from '../../../contract/types';
import { applyExtensions, useExtensions } from '../../../lib/modules/extensions';

export type RowAction = { name: string; label: string; onClick: () => void };

export type ListGridRowActionsProps = {
  item: LightItem;
  actions: RowAction[];
  /** True while the in-row delete confirm shows, which no extension changes */
  isConfirming: boolean;
  registerButton: (key: string, element: HTMLButtonElement | null) => void;
};

/** The actions cell of one row: the core actions run through the row's own extensions */
export const ListGridRowActions = ({
  item,
  actions,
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
      : applyExtensions(extensions, 'updateListRowActions', actions, item);
  return (
    <>
      {shown.map((action) => (
        <button
          key={action.name}
          type="button"
          ref={(element) => registerButton(`${item.ID}:${action.name}`, element)}
          onClick={action.onClick}
        >
          {action.label}
        </button>
      ))}
    </>
  );
};
