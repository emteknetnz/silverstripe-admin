/* eslint-disable jsx-a11y/control-has-associated-label -- the item label wraps its radio */
import type { StateOption } from '../contract/types';
import type { FieldProps } from './types';

type OptionsetFieldProps = FieldProps & { source?: StateOption[] | null };

const OptionsetField = ({
  id,
  name,
  title,
  source,
  value,
  onChange,
  onBlur,
  readOnly,
  disabled,
  describedBy,
}: OptionsetFieldProps) => {
  const chosen = typeof value === 'string' || typeof value === 'number' ? String(value) : null;
  return (
    <div
      role="radiogroup"
      className="optionset"
      aria-label={typeof title === 'string' && title !== '' ? title : undefined}
    >
      {(source ?? []).map((item) => {
        const itemId = `${id}_${item.value}`;
        return (
          <div key={itemId} className="optionset__item form-check">
            <label className="form-check-label" htmlFor={itemId}>
              <input
                type="radio"
                id={itemId}
                name={name}
                className="form-check-input"
                checked={chosen !== null && chosen === String(item.value)}
                disabled={item.disabled || readOnly || disabled}
                aria-describedby={describedBy}
                onChange={() => onChange(item.value)}
                onBlur={() => onBlur()}
              />
              {item.title}
            </label>
          </div>
        );
      })}
    </div>
  );
};

export default OptionsetField;
