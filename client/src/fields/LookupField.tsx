import { _t } from '../lib/i18n';
import type { StateOption } from '../contract/types';
import type { FieldProps } from './types';

type LookupFieldProps = FieldProps & { source?: StateOption[] | null };

const toValues = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value.map((item) => String(item));
  }
  return typeof value === 'string' || typeof value === 'number'
    ? [String(value)].filter(Boolean)
    : [];
};

const LookupField = ({ id, value, source }: LookupFieldProps) => {
  const options = source ?? [];
  const titles = toValues(value).flatMap((chosen) => {
    const option = options.find((item) => String(item.value) === chosen);
    return option ? [option.title] : [];
  });
  return <div id={id}>{titles.length > 0 ? titles.join(', ') : _t('Admin.NONE', 'None')}</div>;
};

export default LookupField;
