/* eslint-disable jsx-a11y/control-has-associated-label -- the field holder labels this control through its id */
import type { FieldProps } from './types';

/** The input's form has a T and drops zero seconds; the server form has a space and always has seconds. */
const toDatetime = (text: string): string | null => {
  if (text === '') {
    return null;
  }
  const withSeconds = /T\d{2}:\d{2}$/.test(text) ? `${text}:00` : text;
  return withSeconds.replace('T', ' ');
};

const DatetimeField = ({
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
    type="datetime-local"
    id={id}
    name={name}
    className="form-control"
    value={typeof value === 'string' ? value.replace(' ', 'T') : ''}
    readOnly={readOnly}
    disabled={disabled}
    aria-invalid={message !== null}
    aria-describedby={describedBy}
    onChange={(event) => onChange(toDatetime(event.target.value))}
    onBlur={() => onBlur()}
  />
);

export default DatetimeField;
