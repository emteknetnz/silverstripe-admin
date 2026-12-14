import Button from '../Button/Button';
import { _t } from '../../lib/i18n';

export type ModalCloseButtonProps = {
    classNames?: string;
    onClosed?: () => void;
};

/**
 * Close button for inside a modal header
 */
const ModalCloseButton = ({
    onClosed,
    classNames = '',
}: ModalCloseButtonProps) => (
    <Button
        className={`btn btn-close btn--icon-xl btn--no-text modal__close-button ${classNames}`}
        onClick={onClosed}
        aria-label={_t('Admin.CLOSE', 'Close')}
        title={_t('Admin.CLOSE', 'Close')}
        icon="cancel"
    />
);

export default ModalCloseButton;
