import type { MouseEvent } from 'react';
import classnames from 'classnames';

export type MobileMenuToggleProps = {
    isOpen: boolean;
    onClick: (event: MouseEvent<HTMLButtonElement>) => void;
    controls?: string;
};

const MobileMenuToggle = ({
    isOpen,
    onClick,
    controls = '',
}: MobileMenuToggleProps) => {
    const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
        event.preventDefault();

        if (typeof onClick === 'function') {
            onClick(event);
        }
    };

    const classes = classnames({
        'cms-mobile-menu-toggle': true,
        'cms-mobile-menu-toggle--open': isOpen,
    });

    return (
        <button
            type="button"
            className={classes}
            {...{ href: '#toggle-mobile-menu' }}
            onClick={handleClick}
            aria-controls={controls}
            aria-expanded={Boolean(isOpen)}
        >
            <span />
            <span />
            <span />
            <span />
        </button>
    );
};

export default MobileMenuToggle;
