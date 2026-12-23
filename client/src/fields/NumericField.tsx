/* eslint-disable jsx-a11y/control-has-associated-label -- the field holder labels this control through its id */
import type { FieldProps } from './types';

const toNumber = (text: string): number | null => {
  if (text === '') {
    return null;
  }
  const number = Number(text);
  return Number.isNaN(number) ? null : number;
};

const NumericField = ({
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
    type="number"
    id={id}
    name={name}
    className="form-control"
    value={typeof value === 'number' ? String(value) : ''}
    readOnly={readOnly}
    aria-invalid={message !== null}
    aria-describedby={describedBy}
    onChange={(event) => onChange(toNumber(event.target.value))}
    onBlur={() => onBlur()}
  />
);

export default NumericField;
