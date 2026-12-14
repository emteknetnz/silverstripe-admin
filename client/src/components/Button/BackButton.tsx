import classnames from 'classnames';
import Button, { type ButtonProps } from './Button';
import { _t } from '../../lib/i18n';

export type BackButtonProps = ButtonProps;

const BackButton = ({
    className,
    noText = true,
    icon = 'left-open-big',
    children = _t('Admin.BACK', 'Back'),
    ...props
}: BackButtonProps) => (
    <Button
        className={classnames(className, 'back-button')}
        noText={noText}
        icon={icon}
        {...props}
    >
        {children}
    </Button>
);

export default BackButton;
