import {
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import CompactTagList from '../CompactTagList';

const tags = [
    { key: 'tag1', label: 'Tag 1' },
    { key: 'tag2', label: 'Tag 2' },
    { key: 'tag3', label: 'Tag 3' },
];

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

test('shows the full list when it fits', () => {
    const { container } = render(<CompactTagList tags={tags} maxSize={500} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(3);
    expect(buttons.map((button) => button.textContent)).toEqual([
        'Tag 1',
        'Tag 2',
        'Tag 3',
    ]);
    for (const button of buttons) {
        expect(button.getAttribute('tabindex')).toBe('0');
    }
    const root = container.firstElementChild;
    expect(root?.classList.contains('compact-tag-list')).toBe(true);
    expect(
        root?.classList.contains('compact-tag-list__show-summary-view'),
    ).toBe(false);
    const placeholder = container.querySelector(
        '.compact-tag-list__placeholder',
    );
    expect(placeholder?.getAttribute('aria-hidden')).toBe('true');
    const hidden = placeholder?.querySelectorAll('.tag-component') ?? [];
    expect(hidden).toHaveLength(3);
    for (const tag of Array.from(hidden)) {
        expect(tag.hasAttribute('tabindex')).toBe(false);
    }
});

test('renders without maxSize or onSummary', () => {
    render(<CompactTagList tags={tags} />);
    expect(screen.getAllByRole('button')).toHaveLength(3);
});

test('renders nothing clickable for an empty list', () => {
    render(<CompactTagList tags={[]} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
});

test('passes the list handlers through', () => {
    const onTagClick = vi.fn();
    const onTagDelete = vi.fn();
    const { container } = render(
        <CompactTagList
            tags={tags}
            maxSize={500}
            deletable
            onTagClick={onTagClick}
            onTagDelete={onTagDelete}
        />,
    );
    const visible = within(
        container.querySelector<HTMLElement>('.compact-tag-list__visible') ??
            container,
    );
    fireEvent.click(visible.getByTitle('Tag 1'));
    const removeButtons = screen.getAllByRole('button', { name: 'Remove Tag' });
    expect(removeButtons).toHaveLength(3);
    fireEvent.click(removeButtons[0]);
    expect(onTagClick).toHaveBeenCalledTimes(1);
    expect(onTagClick).toHaveBeenCalledWith('tag1');
    expect(onTagDelete).toHaveBeenCalledTimes(1);
    expect(onTagDelete).toHaveBeenCalledWith('tag1');
});

test('switches to the summary tag when the list is wider than maxSize', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
        width: 300,
        height: 20,
        top: 0,
        left: 0,
        right: 300,
        bottom: 20,
        x: 0,
        y: 0,
        toJSON: () => ({}),
    });
    const onSummary = vi.fn();
    const onHolderFocus = vi.fn();
    const { container } = render(
        <CompactTagList
            tags={tags}
            maxSize={100}
            onSummary={onSummary}
            onHolderFocus={onHolderFocus}
        />,
    );
    expect(
        container.firstElementChild?.classList.contains(
            'compact-tag-list__show-summary-view',
        ),
    ).toBe(true);
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(1);
    const button = buttons[0];
    expect(button.textContent?.trim()).toBe('3');
    expect(
        button
            .querySelector('span.font-icon-sliders')
            ?.getAttribute('aria-label'),
    ).toBe('filters');
    fireEvent.click(button);
    expect(onSummary).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(button, { key: 'ArrowRight' });
    expect(onHolderFocus).toHaveBeenCalledTimes(1);
});

test('keeps the full list when the width is within maxSize', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
        width: 300,
        height: 20,
        top: 0,
        left: 0,
        right: 300,
        bottom: 20,
        x: 0,
        y: 0,
        toJSON: () => ({}),
    });
    const { container } = render(<CompactTagList tags={tags} maxSize={500} />);
    expect(
        container.firstElementChild?.classList.contains(
            'compact-tag-list__show-summary-view',
        ),
    ).toBe(false);
    expect(screen.getAllByRole('button')).toHaveLength(3);
});
