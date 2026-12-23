import type { StateOption } from '../contract/types';
import type { FieldProps } from './types';

export type DropdownFieldProps = FieldProps & { source?: StateOption[] | null };

const DropdownField = ({
  id,
  name,
  value,
  onChange,
  onBlur,
  message,
  readOnly,
  describedBy,
  source,
  data,
}: DropdownFieldProps) => {
  const options = source ?? [];
  const emptyString = typeof data.emptyString === 'string' ? data.emptyString : '';
  return (
    <select
      id={id}
      name={name}
      className="form-select"
      value={typeof value === 'string' || typeof value === 'number' ? String(value) : ''}
      disabled={readOnly}
      aria-invalid={message !== null}
      aria-describedby={describedBy}
      onChange={(event) => {
        const chosen = options.find((option) => String(option.value) === event.target.value);
        onChange(chosen ? chosen.value : event.target.value);
      }}
      onBlur={() => onBlur()}
    >
      {data.hasEmptyDefault === true ? <option value="">{emptyString}</option> : null}
      {options.map((option) => (
        <option key={String(option.value)} value={String(option.value)} disabled={option.disabled}>
          {option.title}
        </option>
      ))}
    </select>
  );
};

export default DropdownField;
