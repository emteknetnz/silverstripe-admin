import { useState } from 'react';
import { _t, inject } from '../../lib/i18n';
import {
    withUnsavedChangesIndicatorTimer,
    type UnsavedChangesIndicatorState,
    type UnsavedChangesLevel,
} from './UnsavedChangesIndicatorTimer';

const showComponent = (level: UnsavedChangesLevel) =>
    ['notice', 'warning'].includes(level);

const UnsavedChangesIndicator = ({
    level = 'none',
    elapsedMinutes = 0,
}: Partial<UnsavedChangesIndicatorState>) => {
    // aria-live is polite only for the render where the level changed to a shown level
    const [seen, setSeen] = useState<{
        level: UnsavedChangesLevel;
        elapsedMinutes: number;
        ariaLive: 'off' | 'polite';
    }>({ level, elapsedMinutes, ariaLive: 'off' });
    let { ariaLive } = seen;
    if (level !== seen.level || elapsedMinutes !== seen.elapsedMinutes) {
        ariaLive =
            level !== seen.level && showComponent(level) ? 'polite' : 'off';
        setSeen({ level, elapsedMinutes, ariaLive });
    }

    if (!showComponent(level)) {
        return null;
    }
    // String '0' is required for i18n.inject() to work correctly if using a value of 0
    const mins = elapsedMinutes || '0';
    const message = inject(
        _t('Admin.UNSAVED_CHANGES_FULL', 'Unsaved changes: {mins} mins'),
        { mins },
    );
    const shortMessage = inject(
        _t('Admin.UNSAVED_CHANGES_SHORT', '{mins} mins'),
        { mins },
    );
    const icon =
        level === 'warning' ? 'font-icon-attention' : 'font-icon-info-circled';
    const className = `unsaved-changes-indicator unsaved-changes-indicator--${level}`;
    return (
        <div
            className={className}
            title={message}
            role="status"
            aria-live={ariaLive}
        >
            <span
                className={`unsaved-changes-indicator__icon font-icon ${icon}`}
                aria-hidden="true"
            />
            <span className="unsaved-changes-indicator__full">{message}</span>
            <span
                className="unsaved-changes-indicator__short"
                aria-hidden="true"
            >
                {shortMessage}
            </span>
        </div>
    );
};

export { UnsavedChangesIndicator as Component };

export default withUnsavedChangesIndicatorTimer(UnsavedChangesIndicator);
