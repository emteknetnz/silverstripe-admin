import type { MouseEvent, ReactNode } from 'react';
import BackButton from '../Button/BackButton';

export type ToolbarProps = {
    showBackButton?: boolean;
    children?: ReactNode;
    onBackButtonClick?: (e: MouseEvent) => void;
};

/**
 * Display a toolbar with some children, usually a breadcrumb or some actions.
 */
const Toolbar = ({
    showBackButton = false,
    children,
    onBackButtonClick,
}: ToolbarProps) => {
    const onClick = (e: MouseEvent) => {
        e.preventDefault();
        onBackButtonClick?.(e);
    };

    return (
        <div className="toolbar toolbar--north">
            <div className="toolbar__navigation fill-width">
                {showBackButton && (
                    <BackButton
                        onClick={onClick}
                        className="toolbar__back-button"
                    />
                )}
                {children}
            </div>
        </div>
    );
};

export default Toolbar;
