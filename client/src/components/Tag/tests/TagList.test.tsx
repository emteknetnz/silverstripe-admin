import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import TagList, { Component } from '../TagList';

const tags = [
    { key: 'justKey' },
    { key: 'KeyPair', value: '123' },
    { key: 'KeyLabel', label: 'Some label' },
    { key: 'KeyPairLabel', label: 'Some label', value: '123' },
];

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

const items = () =>
    Array.from(screen.getByRole('list').children).filter(
        (child) => child instanceof HTMLElement,
    );

const press = (tag: HTMLElement, key: string) => {
    act(() => tag.focus());
    fireEvent.keyDown(tag, { key });
};

test('renders one list item per tag', () => {
    render(<TagList tags={tags} />);
    const list = screen.getByRole('list');
    expect(list.tagName).toBe('UL');
    expect(list.classList.contains('tag-list')).toBe(true);
    expect(items()).toHaveLength(4);
    for (const item of items()) {
        expect(item.tagName).toBe('LI');
        expect(item.getAttribute('role')).toBe('button');
        expect(item.classList.contains('tag-component')).toBe(true);
        expect(item.getAttribute('tabindex')).toBe('0');
    }
    expect(items().map((item) => item.textContent)).toEqual([
        'justKey',
        'KeyPair: 123',
        'Some label',
        'Some label: 123',
    ]);
    expect(screen.queryByRole('button', { name: 'Remove Tag' })).toBeNull();
});

test('deletable renders a delete button per tag', () => {
    render(<TagList tags={tags} deletable />);
    expect(screen.getAllByRole('button', { name: 'Remove Tag' })).toHaveLength(
        4,
    );
    for (const item of items()) {
        expect(item.getAttribute('tabindex')).toBe('0');
    }
});

test('focusable false removes the tags from the focus order', () => {
    render(<TagList tags={tags} focusable={false} />);
    for (const item of items()) {
        expect(item.hasAttribute('tabindex')).toBe(false);
    }
});

test('exports the component as Component', () => {
    expect(Component).toBe(TagList);
});

test('click and delete call their handlers with the key', () => {
    const onTagClick = vi.fn();
    const onTagDelete = vi.fn();
    render(
        <TagList
            tags={tags}
            deletable
            onTagClick={onTagClick}
            onTagDelete={onTagDelete}
        />,
    );
    fireEvent.click(items()[1]);
    expect(onTagClick).toHaveBeenCalledTimes(1);
    expect(onTagClick).toHaveBeenCalledWith('KeyPair');
    fireEvent.click(
        within(items()[2]).getByRole('button', { name: 'Remove Tag' }),
    );
    expect(onTagDelete).toHaveBeenCalledTimes(1);
    expect(onTagDelete).toHaveBeenCalledWith('KeyLabel');
    expect(onTagClick).toHaveBeenCalledTimes(1);
});

test('Delete removes the tag and focuses the next one', () => {
    const onTagDelete = vi.fn();
    const onHolderFocus = vi.fn();
    render(
        <TagList
            tags={tags}
            deletable
            onTagDelete={onTagDelete}
            onHolderFocus={onHolderFocus}
        />,
    );
    press(items()[1], 'Delete');
    expect(onTagDelete).toHaveBeenCalledWith('KeyPair');
    expect(document.activeElement).toBe(items()[2]);
    expect(onHolderFocus).not.toHaveBeenCalled();
});

test('Delete on the last tag hands focus to the holder', () => {
    const onTagDelete = vi.fn();
    const onHolderFocus = vi.fn();
    render(
        <TagList
            tags={tags}
            deletable
            onTagDelete={onTagDelete}
            onHolderFocus={onHolderFocus}
        />,
    );
    press(items()[3], 'Delete');
    expect(onTagDelete).toHaveBeenCalledWith('KeyPairLabel');
    expect(onHolderFocus).toHaveBeenCalledTimes(1);
});

test('Backspace removes the tag and focuses the previous one', () => {
    const onTagDelete = vi.fn();
    const onHolderFocus = vi.fn();
    render(
        <TagList
            tags={tags}
            deletable
            onTagDelete={onTagDelete}
            onHolderFocus={onHolderFocus}
        />,
    );
    press(items()[1], 'Backspace');
    expect(onTagDelete).toHaveBeenCalledWith('KeyPair');
    expect(document.activeElement).toBe(items()[0]);
});

test('Backspace on the first tag focuses the next one', () => {
    const onTagDelete = vi.fn();
    const onHolderFocus = vi.fn();
    render(
        <TagList
            tags={tags}
            deletable
            onTagDelete={onTagDelete}
            onHolderFocus={onHolderFocus}
        />,
    );
    press(items()[0], 'Backspace');
    expect(onTagDelete).toHaveBeenCalledWith('justKey');
    expect(document.activeElement).toBe(items()[1]);
    expect(onHolderFocus).not.toHaveBeenCalled();
});

test('Backspace on the only tag hands focus to the holder', () => {
    const onTagDelete = vi.fn();
    const onHolderFocus = vi.fn();
    render(
        <TagList
            tags={[{ key: 'only' }]}
            deletable
            onTagDelete={onTagDelete}
            onHolderFocus={onHolderFocus}
        />,
    );
    press(items()[0], 'Backspace');
    expect(onTagDelete).toHaveBeenCalledWith('only');
    expect(onHolderFocus).toHaveBeenCalledTimes(1);
});

test('Delete and Backspace do nothing when not deletable', () => {
    const onTagDelete = vi.fn();
    render(<TagList tags={tags} onTagDelete={onTagDelete} />);
    press(items()[1], 'Delete');
    press(items()[1], 'Backspace');
    expect(onTagDelete).not.toHaveBeenCalled();
});

test('ArrowRight focuses the next tag', () => {
    render(<TagList tags={tags} />);
    press(items()[0], 'ArrowRight');
    expect(document.activeElement).toBe(items()[1]);
});

test('ArrowRight on the last tag hands focus to the holder', () => {
    const onHolderFocus = vi.fn();
    render(<TagList tags={tags} onHolderFocus={onHolderFocus} />);
    press(items()[3], 'ArrowRight');
    expect(onHolderFocus).toHaveBeenCalledTimes(1);
});

test('ArrowLeft focuses the previous tag', () => {
    render(<TagList tags={tags} />);
    press(items()[1], 'ArrowLeft');
    expect(document.activeElement).toBe(items()[0]);
});

test('ArrowLeft on the first tag keeps focus there', () => {
    const onHolderFocus = vi.fn();
    render(<TagList tags={tags} onHolderFocus={onHolderFocus} />);
    press(items()[0], 'ArrowLeft');
    expect(document.activeElement).toBe(items()[0]);
    expect(onHolderFocus).not.toHaveBeenCalled();
});
