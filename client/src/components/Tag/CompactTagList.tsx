import { useState } from 'react';
import classnames from 'classnames';
import TagList, { type TagListProps } from './TagList';
import ResizeAware from '../ResizeAware/ResizeAware';
import SummaryTag from './SummaryTag';

export type CompactTagListProps = TagListProps & {
    maxSize?: number;
    onSummary?: () => void;
};

/**
 * Extension of TagList that is aware of its size and switch to a summary view if greater than a
 * specific width.
 */
const CompactTagList = ({
    maxSize = 0,
    onSummary = () => {},
    ...listProps
}: CompactTagListProps) => {
    const [showSummaryView, setShowSummaryView] = useState(false);

    /**
     * Measure the width of the root node. This will tell us what the maximum size our tag list can
     * be.
     * @returns {number}
     */
    const getPlaceholderSize = (node: HTMLElement) => {
        const placeholder = node.querySelector(
            '.compact-tag-list__placeholder',
        );

        if (placeholder) {
            return placeholder.getBoundingClientRect().width;
        }

        return 0;
    };

    /**
     * Compare placeholderWidth to the max width and decide if we should the showSummaryView state.
     */
    const refreshShowSummaryView = (placeholderWidth: number) => {
        const newShowSummaryView = maxSize < placeholderWidth;

        if (showSummaryView !== newShowSummaryView) {
            setShowSummaryView(newShowSummaryView);
        }
    };

    /**
     * Detect resizing of the TagList placeholder and compare it to the max width our component can
     * occupy. If it's bigger, the summary view is triggered.
     */
    const onResize = (tagListDimension: { width: number }) => {
        refreshShowSummaryView(tagListDimension.width);
    };

    // A ref callback, because it needs the node and runs after every commit
    const measureNode = (node: HTMLDivElement | null) => {
        if (node) {
            refreshShowSummaryView(getPlaceholderSize(node));
        }
    };

    const count = listProps.tags.length;
    const classes = classnames('compact-tag-list', {
        'compact-tag-list__show-summary-view': showSummaryView,
    });

    return (
        <div className={classes} ref={measureNode}>
            <ResizeAware
                onResize={onResize}
                className="compact-tag-list__placeholder"
                aria-hidden
            >
                <TagList {...listProps} focusable={false} />
            </ResizeAware>
            <div className="compact-tag-list__visible">
                {showSummaryView ? (
                    <SummaryTag
                        count={count}
                        onClick={onSummary}
                        onNext={listProps.onHolderFocus}
                    />
                ) : (
                    <TagList {...listProps} />
                )}
            </div>
        </div>
    );
};

export default CompactTagList;
