import PropTypes from 'prop-types';

export type TagData = {
    key: string;
    label?: string;
    value?: string;
};

const TagPropType = PropTypes.shape({
    key: PropTypes.string.isRequired,
    label: PropTypes.string,
    value: PropTypes.string,
});

export default TagPropType;
