import type { StateOption } from '../contract/types';
import type { FieldProps } from './types';

type GroupedDropdownFieldProps = FieldProps & { source?: StateOption[] | null };

type Run = { group: string | null; options: StateOption[] };

const groupOf = (option: StateOption): string | null =>
  typeof option.group === 'string' ? option.group : null;

/** Splits the options into runs of consecutive options with the same group; a run with no group is loose options. */
const toRuns = (options: StateOption[]): Run[] =>
  options.reduce<Run[]>((runs, option) => {
    const group = groupOf(option);
    const last = runs[runs.length - 1];
    if (last && last.group === group) {
      last.options.push(option);
    } else {
      runs.push({ group, options: [option] });
    }
    return runs;
  }, []);

const GroupedDropdownField = ({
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
  data,
}: GroupedDropdownFieldProps) => {
  const options = source ?? [];
  const emptyString = typeof data.emptyString === 'string' ? data.emptyString : '';
  const renderOption = (option: StateOption) => (
    <option key={String(option.value)} value={String(option.value)} disabled={option.disabled}>
      {option.title}
    </option>
  );
  return (
    <select
      id={id}
      name={name}
      className="form-select"
      value={typeof value === 'string' || typeof value === 'number' ? String(value) : ''}
      disabled={readOnly || disabled}
      aria-invalid={message !== null}
      aria-describedby={describedBy}
      onChange={(event) => {
        const chosen = options.find((option) => String(option.value) === event.target.value);
        onChange(chosen ? chosen.value : event.target.value);
      }}
      onBlur={() => onBlur()}
    >
      {data.hasEmptyDefault === true ? <option value="">{emptyString}</option> : null}
      {toRuns(options).map((run, index) =>
        run.group === null ? (
          run.options.map(renderOption)
        ) : (
          <optgroup key={`${run.group}_${index}`} label={run.group}>
            {run.options.map(renderOption)}
          </optgroup>
        ),
      )}
    </select>
  );
};

export default GroupedDropdownField;
