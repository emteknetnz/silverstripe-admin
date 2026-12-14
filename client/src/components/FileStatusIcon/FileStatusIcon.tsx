import { memo } from 'react';
import classNames from 'classnames';
import { UncontrolledTooltip, type UncontrolledTooltipProps } from 'reactstrap';
import { _t } from '../../lib/i18n';

const cssClass = 'file-status-icon';

export type FileStatusIconProps = {
    fileID?: number;
    hasRestrictedAccess?: boolean;
    isTrackedFormUpload?: boolean;
    placement?: UncontrolledTooltipProps['placement'];
    disableTooltip?: boolean;
    extraClassName?: string;
    includeBackground?: boolean;
};

type IconAttributes = {
    className: string;
    'data-title': string;
    'aria-label': string;
};

const buildTrackedFormUpload = (
    hasRestrictedAccess: boolean,
): IconAttributes => {
    const fontIconClass = hasRestrictedAccess
        ? 'font-icon-address-card'
        : 'font-icon-address-card-warning';
    const className = classNames('icon', `${cssClass}__icon`, fontIconClass);
    const dataTitle = hasRestrictedAccess
        ? _t(
              'SilverStripe\\Admin\\FileStatusIcon.TRACKED_FORM_UPLOAD_RESTRICTED',
              'Form submission',
          )
        : _t(
              'SilverStripe\\Admin\\FileStatusIcon.TRACKED_FORM_UPLOAD_UNRESTRICTED',
              'Form submission, unrestricted access',
          );
    return { className, 'data-title': dataTitle, 'aria-label': dataTitle };
};

const buildRestrictedFileAttrs = (): IconAttributes => {
    const className = classNames(
        'icon',
        `${cssClass}__icon`,
        'font-icon-user-lock',
    );
    const dataTitle = _t(
        'SilverStripe\\Admin\\FileStatusIcon.ACCESS_RESTRICTED',
        'Restricted access',
    );
    return { className, 'data-title': dataTitle, 'aria-label': dataTitle };
};

/**
 * File status icon (e.g. restricted access) with a tooltip
 */
const FileStatusIcon = ({
    fileID,
    hasRestrictedAccess = false,
    isTrackedFormUpload = false,
    placement = 'auto',
    extraClassName,
    disableTooltip = false,
    includeBackground,
}: FileStatusIconProps) => {
    if (!isTrackedFormUpload && !hasRestrictedAccess) {
        return null;
    }
    const backgroundClass = includeBackground
        ? 'file-status-icon--background'
        : '';
    const className = classNames([cssClass, backgroundClass, extraClassName]);
    const attrs = isTrackedFormUpload
        ? buildTrackedFormUpload(hasRestrictedAccess)
        : buildRestrictedFileAttrs();
    const idType = isTrackedFormUpload ? 'tracked-form-upload' : 'restricted';
    const id = `FileStatusIcon-${idType}-${fileID}`;
    return (
        <div className={className}>
            <span id={id} {...attrs} />
            {!disableTooltip && (
                <UncontrolledTooltip
                    placement={placement}
                    target={id}
                    delay={{ show: 300, hide: 0 }}
                >
                    {attrs['data-title']}
                </UncontrolledTooltip>
            )}
        </div>
    );
};

// Wrapping export in memo() because the old class component extended React.PureComponent
export default memo(FileStatusIcon);
