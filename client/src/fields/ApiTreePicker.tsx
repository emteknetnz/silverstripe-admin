import { useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Tree } from '../containers/AdminShell/tree/Tree';
import { _t, inject } from '../lib/i18n';
import { isPickerOption, isRecord, readIds } from './selectSupport';
import type { PickerOption } from './selectSupport';
import type { FieldProps } from './types';

const readPicker = (data: FieldProps['data']) => {
  const picker: Record<string, unknown> = isRecord(data.picker) ? data.picker : {};
  const { list, selected, multiple } = picker;
  return {
    list: typeof list === 'string' ? list : '',
    selected: Array.isArray(selected) ? selected.filter(isPickerOption) : [],
    isMultiple: multiple === true,
  };
};

/** The client of a picker of kind `tree`: the chosen titles, and a button that opens the tree below it */
const ApiTreePicker = ({
  id,
  name,
  title,
  value,
  data,
  onChange,
  onBlur,
  readOnly,
  disabled,
  describedBy,
  message,
}: FieldProps) => {
  const { list, selected, isMultiple } = readPicker(data);
  // Only the choices made here: `selected` changes when the schema is read again
  const [chosen, setChosen] = useState<PickerOption[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const isEscapeHandled = useRef(false);
  const isLocked = readOnly || disabled;
  const isShown = isOpen && !isLocked;
  const label = typeof title === 'string' ? title : name;
  const ids = readIds(value, isMultiple);
  const topLevel = _t('Admin.TREE_PICKER_TOP_LEVEL', 'Top level');
  const emptyText = isMultiple ? _t('Admin.NONE', 'None') : topLevel;
  // `selected` leaves out a record that the user cannot view, so an ID can have no title
  const shown = ids
    .map(
      (chosenId) =>
        [...selected, ...chosen].find((item) => item.ID === chosenId)?.Title ?? `#${chosenId}`,
    )
    .join(', ');

  const close = () => {
    setIsOpen(false);
    // The element that held the focus goes with the panel
    buttonRef.current?.focus();
    onBlur();
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && isShown) {
      event.preventDefault();
      event.stopPropagation();
      isEscapeHandled.current = true;
      close();
    }
  };

  const handleKeyUp = (event: KeyboardEvent) => {
    // Reactstrap's Modal closes on the key up, so the same key press would close the dialog too
    if (event.key === 'Escape' && isEscapeHandled.current) {
      event.stopPropagation();
      isEscapeHandled.current = false;
    }
  };

  return (
    <div className="tree-picker" onKeyDown={handleKeyDown} onKeyUp={handleKeyUp}>
      <div className="tree-picker__control">
        <span>{shown || emptyText}</span>
        {/* The save bar focuses the first [aria-invalid="true"] after a failed save */}
        {/* eslint-disable-next-line jsx-a11y/role-supports-aria-props */}
        <button
          type="button"
          ref={buttonRef}
          id={id}
          className="btn btn-secondary"
          disabled={isLocked}
          aria-label={inject(_t('Admin.TREE_PICKER_CHOOSE_FIELD', 'Choose: {title}'), {
            title: label,
          })}
          aria-expanded={isShown}
          aria-describedby={describedBy}
          aria-invalid={message !== null}
          onClick={() => (isOpen ? close() : setIsOpen(true))}
        >
          {_t('Admin.TREE_PICKER_CHOOSE', 'Choose')}
        </button>
      </div>
      {isShown && (
        <div className="tree-picker__panel">
          <Tree
            listUrl={list}
            label={label}
            queryKeyPrefix={['treepicker', list]}
            selectionMode={isMultiple ? 'multiple' : 'single'}
            selectedIds={ids}
            onSelectionChange={(next, item) => {
              setChosen((previous) => [
                ...previous.filter((option) => option.ID !== item.ID),
                { ID: item.ID, Title: item.Title },
              ]);
              if (isMultiple) {
                onChange(next);
                return;
              }
              onChange(item.ID);
              close();
            }}
          />
          {isMultiple ? (
            <button type="button" className="btn btn-secondary" onClick={close}>
              {_t('Admin.TREE_PICKER_DONE', 'Done')}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                onChange(0);
                close();
              }}
            >
              {topLevel}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default ApiTreePicker;
