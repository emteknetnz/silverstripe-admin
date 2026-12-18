/* eslint-disable jsx-a11y/control-has-associated-label -- the field holder labels this control through its id */
import type { FieldProps } from './types';

const TextareaField = ({ id, name, value, onChange, onBlur, message, readOnly }: FieldProps) => (
  <textarea
    id={id}
    name={name}
    className="form-control"
    value={typeof value === 'string' ? value : ''}
    readOnly={readOnly}
    aria-invalid={message !== null}
    onChange={(event) => onChange(event.target.value)}
    onBlur={() => onBlur()}
  />
);

export default TextareaField;
