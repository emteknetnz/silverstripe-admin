import { expect, test } from 'vitest';
import ShortcodeSerialiser, {
    createHTMLSanitiser,
    sanitiseShortCodeProperties,
} from '../ShortcodeSerialiser';

const imageProperties = { id: '4', alt: 'text', name: 'some text' };
const imageTag = '[image id=4 alt="text" name=\'some text\']';
const quoted = { id: '4', title: '\'some\' "title"' };

test('match finds an unwrapped shortcode and not another tag', () => {
    const result = ShortcodeSerialiser.match(
        'image',
        false,
        `<p>${imageTag}</p>`,
    );
    expect(result?.name).toBe('image');
    expect(result?.original).toBe(imageTag);
    expect(result?.properties).toEqual(imageProperties);
    expect(result?.content).toBeNull();
    expect(result?.wrapped).toBe(false);
    expect(
        ShortcodeSerialiser.match(
            'image',
            false,
            '<p>[page id=4 alt="text"]</p>',
        ),
    ).toBeNull();
});

test('match finds a wrapped shortcode and rejects one with no closing tag', () => {
    const original = `${imageTag}Content in here[/image]`;
    const result = ShortcodeSerialiser.match(
        'image',
        true,
        `<p>${original}</p>`,
    );
    expect(result?.name).toBe('image');
    expect(result?.original).toBe(original);
    expect(result?.properties).toEqual(imageProperties);
    expect(result?.content).toBe('Content in here');
    expect(result?.wrapped).toBe(true);
    expect(
        ShortcodeSerialiser.match(
            'image',
            true,
            `<p>${imageTag}Content in here</p>`,
        ),
    ).toBeNull();
});

test('match finds a comma-separated inline shortcode', () => {
    const original = "[page,id='4',title='some%20title']";
    const result = ShortcodeSerialiser.match(
        'page',
        false,
        `<p><a href="${original}">Link here!</a></p>`,
    );
    expect(result?.name).toBe('page');
    expect(result?.original).toBe(original);
    expect(result?.properties).toEqual({ id: '4', title: 'some%20title' });
    expect(result?.content).toBeNull();
    expect(result?.wrapped).toBe(false);
});

test('match returns only the first shortcode', () => {
    const result = ShortcodeSerialiser.match(
        'image',
        false,
        `<p>${imageTag}</p><p>[image id=5]</p>`,
    );
    expect(result?.name).toBe('image');
    expect(result?.original).toBe(imageTag);
});

test.each([
    {
        name: 'an unwrapped object strips double quotes',
        object: { name: 'image', wrapped: false, properties: quoted },
        attributeSafe: false,
        expected: '[image id="4" title="\'some\' title"]',
    },
    {
        name: 'a wrapped object',
        object: {
            name: 'image',
            wrapped: true,
            content: 'Some content here',
            properties: quoted,
        },
        attributeSafe: false,
        expected:
            '[image id="4" title="\'some\' title"]Some content here[/image]',
    },
    {
        name: 'an unwrapped object attribute-safe',
        object: { name: 'image', wrapped: false, properties: quoted },
        attributeSafe: true,
        expected: '[image,id=4,title=sometitle]',
    },
    {
        name: 'a wrapped object attribute-safe',
        object: {
            name: 'image',
            wrapped: true,
            content: 'Some content here',
            properties: quoted,
        },
        attributeSafe: true,
        expected: '[image,id=4,title=sometitle]Some content here[/image]',
    },
    {
        name: 'an object with an empty property value, which is left out',
        object: {
            name: 'image',
            wrapped: false,
            properties: { id: '4', alt: '' },
        },
        attributeSafe: false,
        expected: '[image id="4"]',
    },
])('serialise $name', ({ object, attributeSafe, expected }) => {
    expect(ShortcodeSerialiser.serialise(object, attributeSafe)).toBe(expected);
});

test('createHTMLSanitiser escapes markup and maps undefined to an empty string', () => {
    const sanitise = createHTMLSanitiser();
    expect(sanitise('<b>&</b>')).toBe('&lt;b&gt;&amp;&lt;/b&gt;');
    expect(sanitise(undefined)).toBe('');
});

test('sanitiseShortCodeProperties escapes each value and keeps the keys', () => {
    expect(sanitiseShortCodeProperties({ title: '<i>x</i>', id: '4' })).toEqual(
        {
            title: '&lt;i&gt;x&lt;/i&gt;',
            id: '4',
        },
    );
});
