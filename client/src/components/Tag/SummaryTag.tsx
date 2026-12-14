import Tag, { type TagProps } from './Tag';
import { _t } from '../../lib/i18n';

export type SummaryTagProps = Omit<TagProps, 'dataKey' | 'label'> & {
    label?: string;
    count: number;
};

/**
 * Display a tag with a *filter* icons and a number to summarise a greater number of other tags.
 */
const SummaryTag = ({
    label = _t('Admin.SUMMARY_TAG_LABEL', 'filters'),
    count,
    ...props
}: SummaryTagProps) => (
    <Tag {...props} dataKey="" deletable={false} label={`${count} ${label}`}>
        {count} <span className="font-icon-sliders" aria-label={label} />
    </Tag>
);

export default SummaryTag;
