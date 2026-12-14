import { memo, useState } from 'react';
import type { ReactNode, SyntheticEvent } from 'react';
import {
    Dropdown,
    DropdownToggle,
    DropdownMenu,
    type DropdownProps,
    type DropdownToggleProps,
    type DropdownMenuProps,
} from 'reactstrap';
import classnames from 'classnames';
import { _t } from '../../lib/i18n';

export type ActionMenuProps = Omit<
    DropdownProps,
    'toggle' | 'isOpen' | 'children' | 'className'
> & {
    className?: string;
    dropdownToggleClassNames?: string[];
    dropdownToggleProps?: DropdownToggleProps;
    dropdownToggleChildren?: ReactNode;
    dropdownMenuProps?: DropdownMenuProps;
    toggleCallback?: (event: SyntheticEvent) => void;
    children?: ReactNode;
};

const ActionMenu = ({
    className = '',
    dropdownToggleClassNames = [
        'action-menu__toggle',
        'btn',
        'btn--no-text',
        'btn--icon-xl',
    ],
    dropdownToggleProps = {},
    dropdownToggleChildren = (
        <span className="font-icon-dot-3" aria-hidden="true" />
    ),
    dropdownMenuProps = {},
    toggleCallback,
    children,
    ...restProps
}: ActionMenuProps) => {
    const [isOpen, setIsOpen] = useState(false);

    const toggle = (event: SyntheticEvent) => {
        if (toggleCallback) {
            toggleCallback(event);
        }
        // Force setting state to the end of the execution queue to clear a potential race condition
        // with entwine click handlers
        window.setTimeout(() => setIsOpen(!isOpen), 0);
    };

    const toggleClassName = classnames(
        dropdownToggleClassNames,
        dropdownToggleProps.className,
    );
    const menuClassName = classnames(
        'action-menu__dropdown',
        dropdownMenuProps.className,
    );
    const toggleText = _t('Admin.ACTIONS', 'View actions');

    return (
        <Dropdown
            className={classnames('action-menu', className)}
            isOpen={isOpen}
            toggle={toggle}
            {...restProps}
        >
            <DropdownToggle
                className={toggleClassName}
                title={toggleText}
                aria-label={toggleText}
                {...dropdownToggleProps}
            >
                {dropdownToggleChildren}
            </DropdownToggle>
            <DropdownMenu className={menuClassName} {...dropdownMenuProps}>
                {children}
            </DropdownMenu>
        </Dropdown>
    );
};

// Wrapping export in memo() because the old class component extended React.PureComponent
export default memo(ActionMenu);
