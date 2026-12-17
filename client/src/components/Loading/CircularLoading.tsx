import { memo } from 'react';
import classnames from 'classnames';
import { _t } from '../../lib/i18n';

export type CircularLoadingProps = {
    className?: string;
    block?: boolean;
    size?: string;
};

const CircularLoading = ({
    className,
    size = '6em',
    block = false,
}: CircularLoadingProps) => {
    const classNames = classnames('ss-circular-loading-indicator', className, {
        'ss-circular-loading-indicator--block': block,
    });

    return (
        <div
            style={{ height: size, width: size }}
            className={classNames}
            role="status"
        >
            <span className="visually-hidden">
                {_t('Admin.LOADING', 'Loading...')}
            </span>
        </div>
    );
};

// Wrapping export in React.memo() because the old class component extended React.PureComponent
export default memo(CircularLoading);
