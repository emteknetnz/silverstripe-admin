import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import Tag from '../Tag';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

test.each([
    {
        name: 'key only',
        props: { dataKey: 'MyTagKey' },
        text: 'MyTagKey',
        title: 'MyTagKey',
    },
    {
        name: 'label',
        props: { dataKey: 'MyTagKey', label: 'My Tag Label' },
        text: 'My Tag Label',
        title: 'My Tag Label',
    },
    {
        name: 'value',
        props: { dataKey: 'MyTagKey', value: '123' },
        text: 'MyTagKey: 123',
        title: 'MyTagKey: 123',
    },
    {
        name: 'label and value',
        props: { dataKey: 'MyTagKey', label: 'My Tag Label', value: '123' },
        text: 'My Tag Label: 123',
        title: 'My Tag Label: 123',
    },
])(
    'renders the label from key, label and value: $name',
    ({ props, text, title }) => {
        render(<Tag {...props} />);
        const tag = screen.getByRole('button');
        expect(tag.textContent).toBe(text);
        expect(tag.getAttribute('title')).toBe(title);
        expect(tag.tagName).toBe('SPAN');
        expect(tag.getAttribute('role')).toBe('button');
        expect(tag.classList.contains('tag-component')).toBe(true);
        expect(tag.classList.contains('btn-sm')).toBe(true);
        expect(tag.classList.contains('tag-component--deletable')).toBe(false);
    },
);

const childText = 'Child text';

test('renders children in place of the label', () => {
    render(
        <Tag dataKey="MyTagKey" label="My Tag Label">
            {childText}
        </Tag>,
    );
    const tag = screen.getByRole('button');
    expect(tag.textContent).toBe('Child text');
    expect(tag.getAttribute('title')).toBe('My Tag Label');
});

test('renders the element named by the tag prop', () => {
    render(<Tag dataKey="MyTagKey" tag="li" />);
    expect(screen.getByRole('button').tagName).toBe('LI');
});

test('is focusable by default and has no delete button', () => {
    render(<Tag dataKey="MyTagKey" />);
    expect(screen.getByRole('button').getAttribute('tabindex')).toBe('0');
    expect(screen.queryByRole('button', { name: 'Remove Tag' })).toBeNull();
});

test('has no tabindex when not focusable', () => {
    render(<Tag dataKey="MyTagKey" focusable={false} />);
    expect(screen.getByRole('button').hasAttribute('tabindex')).toBe(false);
});

test('renders a delete button when deletable', () => {
    render(<Tag dataKey="MyTagKey" deletable />);
    const tag = screen.getByTitle('MyTagKey');
    expect(tag.classList.contains('tag-component--deletable')).toBe(true);
    expect(tag.getAttribute('tabindex')).toBe('0');
    const del = screen.getByRole('button', { name: 'Remove Tag' });
    expect(del.tagName).toBe('BUTTON');
    expect(tag.contains(del)).toBe(true);
    expect(del.getAttribute('title')).toBe('Remove Tag');
    expect(del.getAttribute('tabindex')).toBe('-1');
    expect(del.classList.contains('tag-component__delete')).toBe(true);
    expect(del.querySelector('span.font-icon-cancel')).not.toBeNull();
});

test('a deletable tag that is not focusable keeps its delete button out of the focus order', () => {
    render(<Tag dataKey="MyTagKey" deletable focusable={false} />);
    expect(screen.getByTitle('MyTagKey').hasAttribute('tabindex')).toBe(false);
    expect(
        screen
            .getByRole('button', { name: 'Remove Tag' })
            .getAttribute('tabindex'),
    ).toBe('-1');
});

test('click calls onClick with the key and prevents the default', () => {
    const onClick = vi.fn();
    render(<Tag dataKey="MyTagKey" onClick={onClick} />);
    expect(fireEvent.click(screen.getByRole('button'))).toBe(false);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledWith('MyTagKey');
});

test('the delete button calls onDelete and not onClick', () => {
    const onClick = vi.fn();
    const onDelete = vi.fn();
    render(
        <Tag
            dataKey="MyTagKey"
            deletable
            onClick={onClick}
            onDelete={onDelete}
        />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove Tag' }));
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledWith('MyTagKey');
    expect(onClick).not.toHaveBeenCalled();
});

test('keys call the matching handler with the key', () => {
    const onDeleteKey = vi.fn();
    const onBackSpace = vi.fn();
    const onPrevious = vi.fn();
    const onNext = vi.fn();
    render(
        <Tag
            dataKey="MyTagKey"
            deletable
            onDeleteKey={onDeleteKey}
            onBackSpace={onBackSpace}
            onPrevious={onPrevious}
            onNext={onNext}
        />,
    );
    const tag = screen.getByTitle('MyTagKey');
    const pairs: [string, ReturnType<typeof vi.fn>][] = [
        ['Delete', onDeleteKey],
        ['Backspace', onBackSpace],
        ['ArrowLeft', onPrevious],
        ['ArrowRight', onNext],
    ];
    for (const [key, handler] of pairs) {
        expect(fireEvent.keyDown(tag, { key })).toBe(false);
        expect(handler).toHaveBeenCalledTimes(1);
        expect(handler).toHaveBeenCalledWith('MyTagKey');
    }
    expect(fireEvent.keyDown(tag, { key: 'Enter' })).toBe(true);
    for (const [, handler] of pairs) {
        expect(handler).toHaveBeenCalledTimes(1);
    }
});

test('click and keys without handlers throw nothing', () => {
    render(<Tag dataKey="MyTagKey" />);
    const tag = screen.getByRole('button');
    expect(() => {
        fireEvent.click(tag);
        for (const key of ['Delete', 'Backspace', 'ArrowLeft', 'ArrowRight']) {
            fireEvent.keyDown(tag, { key });
        }
    }).not.toThrow();
});

test('focusing the delete button hands focus to the tag', () => {
    render(<Tag dataKey="MyTagKey" deletable />);
    act(() => screen.getByRole('button', { name: 'Remove Tag' }).focus());
    expect(document.activeElement).toBe(screen.getByTitle('MyTagKey'));
});

test('the delete button uses the translated label', () => {
    vi.stubGlobal('ss', {
        i18n: {
            _t: (key: string, fallback: string) =>
                key === 'Admin.REMOVE_TAG' ? 'Tag entfernen' : fallback,
        },
    });
    render(<Tag dataKey="MyTagKey" deletable />);
    const del = screen.getByRole('button', { name: 'Tag entfernen' });
    expect(del.getAttribute('title')).toBe('Tag entfernen');
});
