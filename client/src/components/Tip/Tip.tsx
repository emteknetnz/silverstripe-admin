import PropTypes from 'prop-types';
import { UncontrolledPopover, PopoverBody } from 'reactstrap';
import classNames from 'classnames';
import { _t, inject } from '../../lib/i18n';
import Button from '../Button/Button';

/**
 * List of values that can be passed in the `type` prop of the `<Tip />` component.
 */
export const TIP_TYPES = {
    TITLE: 'title',
    INPUT_GROUP: 'input-group',
} as const;

/**
 * List of values that can be passed in the `importance` prop of the `<Tip />` component.
 * This is only applicable for the TEXT_FIELD type
 */
export const TIP_IMPORTANCE_LEVELS = {
    NORMAL: 'normal',
    HIGH: 'high',
} as const;

export type TipType = (typeof TIP_TYPES)[keyof typeof TIP_TYPES];
export type TipImportance =
    (typeof TIP_IMPORTANCE_LEVELS)[keyof typeof TIP_IMPORTANCE_LEVELS];

export type TipProps = {
    content: string;
    fieldTitle: string;
    icon?: string;
    id: string;
    importance?: TipImportance;
    type?: TipType;
    extraClass?: string;
};

/**
 * Unique attributes related to each `TIP_IMPORTANCE_LEVEL`.
 */
const tipImportanceMap: Record<
    TipImportance,
    { iconColor: string; description: string }
> = {
    [TIP_IMPORTANCE_LEVELS.NORMAL]: {
        iconColor: 'muted',
        description: _t('Admin.NORMAL_TIP', 'Tip'),
    },
    [TIP_IMPORTANCE_LEVELS.HIGH]: {
        iconColor: 'danger',
        description: _t('Admin.IMPORTANT_TIP', 'Important tip'),
    },
};

/**
 * UI element displaying a toggle-able "Tip".
 * The LABEL type will show next to a form field title label
 * The INPUT_GROUP type is designed to be used as an 'input group suffix'.
 */
const Tip = ({
    content,
    fieldTitle,
    icon = 'lamp',
    id,
    importance = TIP_IMPORTANCE_LEVELS.NORMAL,
    type = TIP_TYPES.INPUT_GROUP,
    extraClass,
}: TipProps) => {
    const { iconColor, description } = tipImportanceMap[importance];
    const label = inject(
        _t('Admin.TIP_LABEL', '{description} for {fieldTitle}'),
        {
            description,
            fieldTitle,
        },
    );
    const classes: Array<string | undefined> = ['tip', extraClass];
    if (type === TIP_TYPES.TITLE) {
        classes.push('tip--title');
    } else if (type === TIP_TYPES.INPUT_GROUP) {
        classes.push(
            'tip--input-group',
            'btn--last',
            'btn-outline-secondary',
            `text-${iconColor}`,
        );
    }
    const buttonId = `${id}-tip`;
    const buttonProps = {
        id: buttonId,
        onClick: () => {},
        className: classNames(classes),
        noText: true,
        icon,
    };

    return (
        <>
            <Button {...buttonProps}>{label}</Button>
            <UncontrolledPopover
                trigger="legacy"
                placement="top-end"
                target={buttonId}
            >
                <PopoverBody>{content}</PopoverBody>
            </UncontrolledPopover>
        </>
    );
};

/**
 * Core PropType shape for a Tip when used with a form field.
 */
export const tipShape = {
    content: PropTypes.string.isRequired,
    importance: PropTypes.oneOf(Object.values(TIP_IMPORTANCE_LEVELS)),
    type: PropTypes.oneOf(Object.values(TIP_TYPES)),
    icon: PropTypes.string,
};

export default Tip;
