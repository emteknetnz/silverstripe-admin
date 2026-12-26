/* eslint-disable jsx-a11y/control-has-associated-label -- the field holder labels this control through its id */
import type { FieldProps } from './types';

const DateField = ({
  id,
  name,
  value,
  onChange,
  onBlur,
  message,
  readOnly,
  disabled,
  describedBy,
}: FieldProps) => (
  <input
    type="date"
    id={id}
    name={name}
    className="form-control"
    value={typeof value === 'string' ? value : ''}
    readOnly={readOnly}
    disabled={disabled}
    aria-invalid={message !== null}
    aria-describedby={describedBy}
    onChange={(event) => onChange(event.target.value === '' ? null : event.target.value)}
    onBlur={() => onBlur()}
  />
);

export default DateField;
