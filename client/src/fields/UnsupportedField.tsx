import type { FormField } from '../contract/types';
import { _t, inject } from '../lib/i18n';

export type UnsupportedFieldProps = FormField & { value?: unknown };

const getOriginalClassName = (data: FormField['data']): string => {
    const { unsupported } = data;
    if (
        typeof unsupported === 'object' &&
        unsupported !== null &&
        'className' in unsupported &&
        typeof unsupported.className === 'string'
    ) {
        return unsupported.className;
    }
    return '';
};

const UnsupportedField = ({ title, value, data }: UnsupportedFieldProps) => (
    <div className="unsupported-field">
        {typeof title === 'string' && title ? (
            <p className="form-label">{title}</p>
        ) : null}
        {typeof value === 'string' || typeof value === 'number' ? (
            <p>{String(value)}</p>
        ) : null}
        <p className="form-text">
            {inject(
                _t(
                    'Admin.UNSUPPORTED_FIELD',
                    'This field ({className}) cannot be edited here.',
                ),
                { className: getOriginalClassName(data) },
            )}
        </p>
    </div>
);

export default UnsupportedField;
