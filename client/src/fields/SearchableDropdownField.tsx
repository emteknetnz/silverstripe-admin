import Select from 'react-select';
import { _t } from '../lib/i18n';
import { SELECT_CLASS_PREFIX, isRecord, keepInputStyles, useDescribedInput } from './selectSupport';
import type { FieldProps } from './types';

type Choice = { value: string | number; label: string };

const isEmptyValue = (value: unknown): boolean => value === 0 || value === '';

const readChoices = (options: unknown): Choice[] => {
  if (!Array.isArray(options)) {
    return [];
  }
  return options.flatMap((option: unknown): Choice[] => {
    if (!isRecord(option)) {
      return [];
    }
    const { value, label } = option;
    const isValue = typeof value === 'string' || typeof value === 'number';
    if (!isValue || typeof label !== 'string' || isEmptyValue(value)) {
      return [];
    }
    return [{ value, label }];
  });
};

const SearchableDropdownField = ({
  id,
  value,
  data,
  onChange,
  onBlur,
  message,
  readOnly,
  disabled,
  describedBy,
}: FieldProps) => {
  const choices = readChoices(data.options);
  const Input = useDescribedInput<Choice, false>(describedBy);
  const chosen =
    typeof value === 'string' || typeof value === 'number'
      ? (choices.find((choice) => String(choice.value) === String(value)) ?? null)
      : null;
  const placeholder =
    typeof data.placeholder === 'string'
      ? data.placeholder
      : _t('Admin.PICKER_PLACEHOLDER', 'Select...');
  const isLocked = readOnly || disabled;

  return (
    <Select<Choice, false>
      unstyled
      className={SELECT_CLASS_PREFIX}
      classNamePrefix={SELECT_CLASS_PREFIX}
      classNames={{ noOptionsMessage: () => `${SELECT_CLASS_PREFIX}__menu-notice` }}
      inputId={id}
      options={choices}
      value={chosen}
      getOptionValue={(choice) => String(choice.value)}
      filterOption={(choice, text) => choice.label.toLowerCase().includes(text.toLowerCase())}
      isClearable={data.clearable === true}
      isDisabled={isLocked}
      aria-invalid={message !== null}
      placeholder={placeholder}
      noOptionsMessage={() => _t('Admin.PICKER_NO_OPTIONS', 'No options')}
      components={{ Input }}
      styles={keepInputStyles}
      onChange={(choice) => {
        if (!isLocked) {
          onChange(choice === null ? 0 : choice.value);
        }
      }}
      onBlur={() => onBlur()}
    />
  );
};

export default SearchableDropdownField;
