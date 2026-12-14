import type {
    ButtonHTMLAttributes,
    ElementType,
    FocusEvent,
    KeyboardEvent,
    MouseEvent,
    ReactNode,
} from 'react';
import Button from '../Button/Button';
import classnames from 'classnames';
import { _t } from '../../lib/i18n';

/**
 * High jack some keys to fire off matching events.
 * @param e KeyDown event.
 * @param key Key tag to trigger.
 * @param onDelete Function to trigger when the delete key is press.
 * @param onBackSpace Function to trigger when the backspace key is press.
 * @return void
 */
type KeyHandler = (key: string) => void;

const onKeyDown = (
    e: KeyboardEvent,
    key: string,
    onDeleteKey: KeyHandler,
    onBackSpace: KeyHandler,
    onPrevious: KeyHandler,
    onNext: KeyHandler,
) => {
    switch (e.key) {
        case 'Backspace':
            e.preventDefault();
            onBackSpace(key);
            break;
        case 'Delete':
            e.preventDefault();
            onDeleteKey(key);
            break;
        case 'ArrowLeft':
            e.preventDefault();
            onPrevious(key);
            break;
        case 'ArrowRight':
            e.preventDefault();
            onNext(key);
            break;
        default:
            // Let the browser handle all other cases natively.
            break;
    }
};

/**
 * Combine the key, label and value to generate the text of the tag.
 * @param key Key of tag. Will be used as fallback if label is not provide
 * @param label Text to attach to the tag.
 * @param value Optional value attached to the tag.
 * @returns {string}
 */
const makeLabel = (key: string, label?: string, value?: string) =>
    (label || key) + (value ? `: ${value}` : '');

export type TagProps = Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    'onClick' | 'children' | 'label' | 'value'
> & {
    onClick?: KeyHandler;
    onDelete?: KeyHandler;
    onDeleteKey?: KeyHandler;
    onBackSpace?: KeyHandler;
    onPrevious?: KeyHandler;
    onNext?: KeyHandler;
    deletable?: boolean;
    dataKey: string;
    label?: string;
    value?: string;
    focusable?: boolean;
    tag?: ElementType;
    children?: ReactNode;
};

/**
 * Component to display a tag the user can interact with.
 */
const Tag = ({
    onClick = () => {},
    onDelete = () => {},
    onDeleteKey = () => {},
    onBackSpace = () => {},
    onPrevious = () => {},
    onNext = () => {},
    deletable = false,
    dataKey,
    label,
    value,
    children,
    focusable = true,
    tag = 'span',
    ...props
}: TagProps) => {
    const title = makeLabel(dataKey, label, value);
    return (
        <Button
            {...props}
            tag={tag}
            role="button"
            className={classnames('tag-component', 'btn-sm', {
                'tag-component--deletable': deletable,
            })}
            onClick={(e: MouseEvent) => {
                e.preventDefault();
                onClick(dataKey);
            }}
            tabIndex={focusable ? 0 : undefined}
            onKeyDown={(e: KeyboardEvent) => {
                onKeyDown(
                    e,
                    dataKey,
                    onDeleteKey,
                    onBackSpace,
                    onPrevious,
                    onNext,
                );
            }}
            title={title}
        >
            {deletable && (
                <DeleteButton onDelete={onDelete} dataKey={dataKey} />
            )}
            {children || title}
        </Button>
    );
};

/**
 * Move focus to parent element. We don't want delete button to be focusable.
 * @param e
 */
const focusOnParent = (e: FocusEvent<HTMLElement>) => {
    e.target.parentElement?.focus();
};

/**
 * Optional _remove tag_ button displayed in the tag.
 * @param dataKey
 * @param onDelete
 * @param focusable
 * @returns {*}
 * @constructor
 */
const DeleteButton = ({
    dataKey,
    onDelete,
}: {
    dataKey: string;
    onDelete: KeyHandler;
}) => (
    <Button
        onClick={(e: MouseEvent) => {
            e.stopPropagation();
            e.preventDefault();
            onDelete(dataKey);
        }}
        aria-label={_t('Admin.REMOVE_TAG', 'Remove Tag')}
        title={_t('Admin.REMOVE_TAG', 'Remove Tag')}
        onFocus={focusOnParent}
        tabIndex={-1}
        className="tag-component__delete btn--no-text btn--icon-sm"
        icon="cancel"
    />
);

export default Tag;
