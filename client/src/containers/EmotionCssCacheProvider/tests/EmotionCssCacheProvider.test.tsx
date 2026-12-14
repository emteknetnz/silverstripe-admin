import createCache from '@emotion/cache';
import { ClassNames } from '@emotion/react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import EmotionCssCacheProvider from '../EmotionCssCacheProvider';

const label = 'Styled';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(window, 'ssReactSelectCache');
    document.head.innerHTML = '';
});

const tree = (
    <EmotionCssCacheProvider>
        <ClassNames>
            {(emotion) => (
                <span className={emotion.css({ color: 'red' })}>{label}</span>
            )}
        </ClassNames>
    </EmotionCssCacheProvider>
);

test('creates the react-select cache once and gives it to its children', () => {
    const { rerender } = render(tree);
    const first = window.ssReactSelectCache;
    expect(screen.getByText(label).className).toMatch(/^react-select-/);
    expect(first?.key).toBe('react-select');
    rerender(tree);
    expect(window.ssReactSelectCache).toBe(first);
});

test('inserts Emotion styles right after the title, before the admin styles', () => {
    const title = document.createElement('title');
    const marker = document.createElement('style');
    marker.id = 'admin-styles';
    document.head.append(title, marker);
    render(tree);
    const tag = document.head.querySelector(
        'style[data-emotion="react-select"]',
    );
    if (!tag) throw new Error('Emotion style tag not found');
    expect(title.nextElementSibling).toBe(tag);
    expect(
        tag.compareDocumentPosition(marker) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).not.toBe(0);
});

test('uses an existing window.ssReactSelectCache as it is', () => {
    const preset = createCache({ key: 'preset' });
    window.ssReactSelectCache = preset;
    render(tree);
    expect(window.ssReactSelectCache).toBe(preset);
    expect(screen.getByText(label).className).toMatch(/^preset-/);
});
