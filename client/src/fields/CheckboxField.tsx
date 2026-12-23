/* eslint-disable jsx-a11y/control-has-associated-label -- the field holder labels this control through its id */
import type { FieldProps } from './types';

// HTML ignores `readonly` on a checkbox, so a read-only checkbox is disabled
const CheckboxField = ({
  id,
  name,
  value,
  onChange,
  onBlur,
  message,
  readOnly,
  describedBy,
}: FieldProps) => (
  <input
    type="checkbox"
    id={id}
    name={name}
    className="form-check-input"
    checked={value === true}
    disabled={readOnly}
    aria-invalid={message !== null}
    aria-describedby={describedBy}
    onChange={(event) => onChange(event.target.checked)}
    onBlur={() => onBlur()}
  />
);

export default CheckboxField;
