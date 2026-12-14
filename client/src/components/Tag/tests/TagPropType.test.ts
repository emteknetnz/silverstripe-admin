import PropTypes from 'prop-types';
import { expect, test } from 'vitest';
import { expectConsole } from '../../../../../../../../tests/setup/console-guard';
import TagPropType from '../TagPropType';

test('is a prop type validator function', () => {
    expect(typeof TagPropType).toBe('function');
});

test('accepts a valid tag shape', () => {
    PropTypes.checkPropTypes(
        { tags: PropTypes.arrayOf(TagPropType) },
        { tags: [{ key: 'a', label: 'A', value: '1' }] },
        'prop',
        'ValidTags',
    );
    expect(true).toBe(true);
});

test('rejects a tag with no key', () => {
    expectConsole('error', /tags\[0\]\.key.*is marked as required/);
    PropTypes.checkPropTypes(
        { tags: PropTypes.arrayOf(TagPropType) },
        { tags: [{ label: 'A' }] },
        'prop',
        'MissingKeyTags',
    );
    expect(true).toBe(true);
});
