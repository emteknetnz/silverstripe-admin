/* eslint-disable jsx-a11y/control-has-associated-label -- the field holder labels this control through its id */
import type { FieldProps } from './types';

const TextField = ({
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
    type="text"
    id={id}
    name={name}
    className="form-control"
    value={typeof value === 'string' ? value : ''}
    readOnly={readOnly}
    aria-invalid={message !== null}
    aria-describedby={describedBy}
    onChange={(event) => onChange(event.target.value)}
    onBlur={() => onBlur()}
  />
);

export default TextField;
