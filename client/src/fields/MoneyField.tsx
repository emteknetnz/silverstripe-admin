/* eslint-disable jsx-a11y/control-has-associated-label -- the field holder labels this control through its id */
import { _t } from '../lib/i18n';
import type { FieldProps } from './types';

interface MoneyValue {
  Amount: number | null;
  Currency: string;
}

const toNumber = (text: string): number | null => {
  if (text === '') {
    return null;
  }
  const number = Number(text);
  return Number.isNaN(number) ? null : number;
};

const readMoney = (value: unknown): MoneyValue => {
  if (typeof value !== 'object' || value === null) {
    return { Amount: null, Currency: '' };
  }
  const amount = 'Amount' in value && typeof value.Amount === 'number' ? value.Amount : null;
  const currency = 'Currency' in value && typeof value.Currency === 'string' ? value.Currency : '';
  return { Amount: amount, Currency: currency };
};

const MoneyField = ({
  id,
  name,
  value,
  onChange,
  onBlur,
  message,
  readOnly,
  disabled,
  describedBy,
}: FieldProps) => {
  const money = readMoney(value);
  return (
    <div className="input-group">
      <input
        type="number"
        step="any"
        id={id}
        name={`${name}[Amount]`}
        className="form-control"
        value={money.Amount === null ? '' : String(money.Amount)}
        readOnly={readOnly}
        disabled={disabled}
        aria-invalid={message !== null}
        aria-describedby={describedBy}
        onChange={(event) => onChange({ ...money, Amount: toNumber(event.target.value) })}
        onBlur={() => onBlur()}
      />
      <input
        type="text"
        name={`${name}[Currency]`}
        className="form-control"
        aria-label={_t('Admin.CURRENCY', 'Currency')}
        value={money.Currency}
        readOnly={readOnly}
        disabled={disabled}
        aria-invalid={message !== null}
        onChange={(event) => onChange({ ...money, Currency: event.target.value })}
        onBlur={() => onBlur()}
      />
    </div>
  );
};

export default MoneyField;
