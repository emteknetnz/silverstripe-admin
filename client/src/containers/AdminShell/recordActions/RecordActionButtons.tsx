import type { ReactNode } from 'react';
import type { RecordActionTools } from '../form/recordActions';
import MoreOptions from './MoreOptions';
import type { RecordScreenAction } from './RecordScreenAction';

type RecordActionButtonsProps = {
  actions: RecordScreenAction[];
  tools: RecordActionTools;
  /** Shows in "More options", before the actions of the group `more` */
  information?: ReactNode;
};

/** The `major` actions of a record screen as buttons, then "More options" with the rest */
const RecordActionButtons = ({ actions, tools, information }: RecordActionButtonsProps) => {
  const moreActions = actions.filter(({ group }) => group === 'more');

  const renderButton = (action: RecordScreenAction, className: string, dismiss?: () => void) => {
    const { name, label, onClick, disabled } = action;
    const isBusy = tools.isBusy(name);
    const choose = () => {
      dismiss?.();
      const result = onClick();
      // Only an action that returns a promise is busy
      if (result instanceof Promise) {
        void tools.run(name, () => result);
      }
    };
    return (
      <button
        key={name}
        type="button"
        className={className}
        aria-disabled={disabled || isBusy ? true : undefined}
        aria-busy={isBusy ? true : undefined}
        onClick={disabled || isBusy ? undefined : choose}
      >
        {label}
      </button>
    );
  };

  return (
    <>
      {actions
        .filter(({ group }) => group !== 'more')
        .map((action) => renderButton(action, 'btn btn-primary'))}
      {((information !== undefined && information !== null) || moreActions.length > 0) && (
        <MoreOptions>
          {(dismiss) => (
            <>
              {information}
              {moreActions.map((action) => renderButton(action, 'btn btn-secondary', dismiss))}
            </>
          )}
        </MoreOptions>
      )}
    </>
  );
};

export default RecordActionButtons;
