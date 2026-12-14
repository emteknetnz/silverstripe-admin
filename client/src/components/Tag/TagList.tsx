import Tag from './Tag';
import type { TagData } from './TagPropType';

/**
 * Whatever the focus should move forward.
 * @type {boolean}
 */
const FORWARD = true;

/**
 * Whatever the focus should move backwards
 * @type {boolean}
 */
const BACKWARD = false;

/**
 * Move the focus to a sibling in the tag list.
 * @param bool direction Whatever the focus should move backwards or forwards.
 * @returns {boolean} Whatever a sibling was found in the requested direction.
 */
const moveFocus = (direction: boolean): boolean => {
    const sibling =
        document.activeElement?.[
            direction ? 'nextElementSibling' : 'previousElementSibling'
        ];

    if (sibling instanceof HTMLElement) {
        sibling.focus();
        return true;
    }

    return false;
};

export type TagListProps = {
    tags: TagData[];
    deletable?: boolean;
    focusable?: boolean;
    onTagDelete?: (key: string) => void;
    onTagClick?: (key: string) => void;
    onHolderFocus?: () => void;
};

/**
 * Group a list of tags together. Tag can be interacted with by clicking on them or removing them.
 * Some key event are overwritten to make it easier to navigate the tags:
 * * Backspace is assume to remove a tag and move the focus backwards.
 * * Delete is assume to remove a tag and move the focus forward.
 * * Arrow keys can be used to move the focus from tag to tag.
 *
 * @param TagPropType[] tags Data used to generated the tags.
 * @param bool deletable Whatever the tags should have a delete action.
 * @param bool focusable Whatever the tags should be in the focus order.
 * @param func onTagDelete Handler for when the delete action of a tag is triggered. The key of the
 * tag to delete is passed as an argument.
 * @param func onTagClick Handler for when a tag is clicked. The key of the tag is passed as an
 * argument.
 * @param func onHolderFocus Handler for when actions on the tags would causes it to loose focus and
 * the focus should be return to the parent component.
 * @returns {*}
 * @constructor
 */
const TagList = ({
    tags,
    deletable = false,
    focusable = true,
    onTagDelete = () => {},
    onTagClick = () => {},
    onHolderFocus = () => {},
}: TagListProps) => {
    const onDeleteKey = (key: string) => {
        if (!moveFocus(FORWARD)) {
            onHolderFocus();
        }
        onTagDelete(key);
    };

    const onBackSpace = (key: string) => {
        if (!moveFocus(BACKWARD) && !moveFocus(FORWARD)) {
            onHolderFocus();
        }
        onTagDelete(key);
    };

    return (
        <ul className="tag-list">
            {tags.map(({ key, ...props }) => (
                <Tag
                    {...props}
                    key={key}
                    tag="li"
                    deletable={deletable}
                    dataKey={key}
                    focusable={focusable}
                    onDelete={onTagDelete}
                    onDeleteKey={deletable ? onDeleteKey : undefined}
                    onBackSpace={deletable ? onBackSpace : undefined}
                    onNext={() => {
                        if (!moveFocus(FORWARD)) {
                            onHolderFocus();
                        }
                    }}
                    onPrevious={() => {
                        moveFocus(BACKWARD);
                    }}
                    onClick={onTagClick}
                />
            ))}
        </ul>
    );
};

export { TagList as Component };
export default TagList;
