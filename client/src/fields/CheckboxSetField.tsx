/* eslint-disable jsx-a11y/control-has-associated-label -- the item label wraps its checkbox */
import type { StateOption } from '../contract/types';
import { isSabotaged } from '../lib/sabotage';
import type { FieldProps } from './types';

type CheckboxSetFieldProps = FieldProps & { source?: StateOption[] | null };

const toCodes = (value: unknown): string[] =>
  Array.isArray(value) ? value.map((code) => String(code)) : [];

const toReasons = (item: StateOption): string[] =>
  Array.isArray(item.inherited) ? item.inherited.map((reason) => String(reason)) : [];

const CheckboxSetField = ({
  id,
  title,
  source,
  value,
  onChange,
  onBlur,
  readOnly,
  describedBy,
}: CheckboxSetFieldProps) => {
  const items = source ?? [];
  const codes = toCodes(value);
  const isInherited = (item: StateOption): boolean => toReasons(item).length > 0;
  const isChecked = (item: StateOption): boolean =>
    codes.includes(String(item.value)) || isInherited(item);

  const toggle = (toggled: StateOption, checked: boolean) => {
    // Jig sabotage switch, removed before the pull requests (see Sabotage)
    const keepsInherited = isSabotaged('checkbox-set-sends-inherited');
    const next = items
      .filter((item) => {
        if (item === toggled) {
          return checked;
        }
        return keepsInherited ? isChecked(item) : isChecked(item) && !isInherited(item);
      })
      .map((item) => item.value);
    onChange(next);
  };

  return (
    <div
      role="group"
      className="checkbox-set"
      aria-label={typeof title === 'string' && title !== '' ? title : undefined}
    >
      {items.map((item) => {
        const itemId = `${id}_${item.value}`;
        const reasons = toReasons(item);
        const reasonId = `${itemId}_reason`;
        const describedByIds =
          [describedBy, reasons.length > 0 ? reasonId : undefined]
            .filter((token) => token !== undefined)
            .join(' ') || undefined;
        return (
          <div key={itemId} className="checkbox-set__item form-check">
            <label className="form-check-label" htmlFor={itemId}>
              <input
                type="checkbox"
                id={itemId}
                className="form-check-input"
                checked={isChecked(item)}
                disabled={item.disabled || readOnly}
                aria-describedby={describedByIds}
                onChange={(event) => toggle(item, event.target.checked)}
                onBlur={() => onBlur()}
              />
              {item.title}
            </label>
            {reasons.length > 0 ? (
              <span className="checkbox-set__reason form-text" id={reasonId}>
                {reasons.join('; ')}
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};

export default CheckboxSetField;
