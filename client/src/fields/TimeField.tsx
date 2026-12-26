/* eslint-disable jsx-a11y/control-has-associated-label -- the field holder labels this control through its id */
import type { FieldProps } from './types';

/** The browser gives HH:MM when the seconds are zero; the server form always has seconds. */
const toTime = (text: string): string | null => {
  if (text === '') {
    return null;
  }
  return /^\d{2}:\d{2}$/.test(text) ? `${text}:00` : text;
};

const TimeField = ({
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
    type="time"
    id={id}
    name={name}
    className="form-control"
    value={typeof value === 'string' ? value : ''}
    readOnly={readOnly}
    disabled={disabled}
    aria-invalid={message !== null}
    aria-describedby={describedBy}
    onChange={(event) => onChange(toTime(event.target.value))}
    onBlur={() => onBlur()}
  />
);

export default TimeField;
