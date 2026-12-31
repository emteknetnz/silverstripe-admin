/* eslint-disable jsx-a11y/control-has-associated-label -- the field holder labels this control through its id */
import type { StateOption } from '../contract/types';
import type { FieldProps } from './types';

/** `source` holds the options of a read-only dropdown, which this file shows too */
type TextFieldProps = FieldProps & { source?: StateOption[] | null };

const toText = (value: unknown, source: StateOption[]): string => {
  // A read-only number, such as an error code, comes as a number
  const text = typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  return source.find((option) => String(option.value) === text)?.title ?? text;
};

const TextField = ({
  id,
  name,
  value,
  onChange,
  onBlur,
  message,
  readOnly,
  disabled,
  describedBy,
  source,
}: TextFieldProps) => (
  <input
    type="text"
    id={id}
    name={name}
    className="form-control"
    value={toText(value, source ?? [])}
    readOnly={readOnly}
    disabled={disabled}
    aria-invalid={message !== null}
    aria-describedby={describedBy}
    onChange={(event) => onChange(event.target.value)}
    onBlur={() => onBlur()}
  />
);

export default TextField;
