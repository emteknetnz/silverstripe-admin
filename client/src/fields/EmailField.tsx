/* eslint-disable jsx-a11y/control-has-associated-label -- the field holder labels this control through its id */
import type { FieldProps } from './types';

const EmailField = ({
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
    type="email"
    id={id}
    name={name}
    className="form-control"
    value={typeof value === 'string' ? value : ''}
    readOnly={readOnly}
    disabled={disabled}
    aria-invalid={message !== null}
    aria-describedby={describedBy}
    onChange={(event) => onChange(event.target.value)}
    onBlur={() => onBlur()}
  />
);

export default EmailField;
