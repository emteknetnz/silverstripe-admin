import classnames from 'classnames';
import Button from '../Button/Button';
import { _t } from '../../lib/i18n';

const label = _t('Admin.SHOW_SEARCH', 'Show search');

const toggleBtnClasses = (toggled?: boolean) =>
    classnames('btn--no-text', 'search-toggle', 'btn--icon-lg', {
        'search-toggle__active': toggled,
    });

export type SearchToggleProps = {
    onToggle?: () => void;
    toggled?: boolean;
};

/**
 * Simple Search toggle than can be use to enable/disable a Search component.
 */
const SearchToggle = ({ onToggle, toggled }: SearchToggleProps) => (
    <Button
        title={label}
        onClick={onToggle}
        className={toggleBtnClasses(toggled)}
        icon="search"
    >
        <span className="visually-hidden">{label}</span>
    </Button>
);

export { SearchToggle as Component };

export default SearchToggle;
