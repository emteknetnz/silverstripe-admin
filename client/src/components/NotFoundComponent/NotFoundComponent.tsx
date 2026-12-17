import classnames from 'classnames';
import FormAlert from '../FormAlert/FormAlert';
import { _t, inject } from '../../lib/i18n';

export type NotFoundComponentProps = {
    name?: string;
    itemName?: string;
    className?: string;
    title?: string;
    value?: string;
};

/**
 * The placeholder for an unsupported or failed component. `className` is the
 * PHP class of the field and `title` its title. `itemName` is set by
 * lib/dependency-injection/loadComponent.js, whose `className` is a CSS class.
 */
const NotFoundComponent = ({
    itemName,
    name,
    className,
    title,
    value,
}: NotFoundComponentProps) => (
    <div className={classnames(itemName, 'not-found-component')}>
        {title ? <p>{title}</p> : null}
        <FormAlert
            value={inject(
                _t(
                    'Admin.NOT_FOUND_COMPONENT',
                    'The component here ({component}) failed to load, there is a chance that you may lose data when saving due to this.',
                ),
                { component: itemName ?? className ?? '' },
            )}
        />
        {name && typeof value === 'string' ? (
            <input type="hidden" name={name} value={value} />
        ) : null}
    </div>
);

export default NotFoundComponent;
