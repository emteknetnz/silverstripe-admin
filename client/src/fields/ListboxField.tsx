import { useMemo } from 'react';
import type { ComponentType } from 'react';
import Select, { components } from 'react-select';
import type { InputProps, StylesConfig } from 'react-select';
import type { StateOption } from '../contract/types';
import { _t } from '../lib/i18n';
import type { FieldProps } from './types';

type ListboxFieldProps = FieldProps & { source?: StateOption[] | null };

const toChosen = (value: unknown, items: StateOption[]): StateOption[] => {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((chosen) => {
    const item = items.find((candidate) => String(candidate.value) === String(chosen));
    return item ? [item] : [];
  });
};

// react-select hides the input of a disabled select, which takes the read-only field out of the accessibility tree,
// and sets pointer-events: none on it, which ListboxField.css sets instead
const keepInputStyles: StylesConfig<StateOption, true> = {
  input: (base) => ({ ...base, visibility: 'visible' }),
  container: (base) => ({ ...base, pointerEvents: 'auto' }),
};

const ListboxField = ({
  id,
  value,
  source,
  onChange,
  onBlur,
  message,
  readOnly,
  describedBy,
}: ListboxFieldProps) => {
  const items = source ?? [];

  // react-select sets its own aria-describedby on the input, so the field's replaces it
  const Input = useMemo<ComponentType<InputProps<StateOption, true>>>(() => {
    const DescribedInput = (props: InputProps<StateOption, true>) => (
      <components.Input {...props} aria-describedby={describedBy} />
    );
    return DescribedInput;
  }, [describedBy]);

  return (
    <Select<StateOption, true>
      isMulti
      unstyled
      classNamePrefix="listbox-field"
      className="listbox-field"
      classNames={{
        multiValueLabel: () => 'listbox-field__chip-label',
        multiValueRemove: () => 'listbox-field__chip-remove',
      }}
      inputId={id}
      options={items}
      value={toChosen(value, items)}
      getOptionValue={(item) => String(item.value)}
      getOptionLabel={(item) => item.title}
      isOptionDisabled={(item) => item.disabled}
      isDisabled={readOnly}
      blurInputOnSelect={false}
      aria-invalid={message !== null}
      placeholder={_t('Admin.LISTBOX_PLACEHOLDER', 'Select...')}
      noOptionsMessage={() => _t('Admin.LISTBOX_NO_OPTIONS', 'No options')}
      components={{ Input }}
      styles={keepInputStyles}
      onChange={(chosen) => {
        if (!readOnly) {
          onChange(chosen.map((item) => item.value));
        }
      }}
      onBlur={() => onBlur()}
    />
  );
};

export default ListboxField;
