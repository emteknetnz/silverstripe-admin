import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import Loading from '../Loading';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const maskPrefix = 'spinner__animation__mask_right_';

test('keeps its SVG ids stable across a re-render', () => {
    const { container, rerender } = render(<Loading />);
    const first = container.querySelector('clipPath')?.id;
    rerender(<Loading />);
    const second = container.querySelector('clipPath')?.id;
    expect(second).toBe(first);
    expect(first?.startsWith(maskPrefix)).toBe(true);
});

test('renders the spinner in the default container class with consistent ids', () => {
    const { container } = render(<Loading />);
    const outer = container.firstElementChild;
    if (!outer) {
        throw new Error('Loading rendered nothing');
    }
    expect(outer.tagName).toBe('DIV');
    expect(outer.className).toBe('flexbox-area-grow');
    expect(
        outer.querySelector(
            'div.cms-content-loading-overlay.ui-widget-overlay-light',
        ),
    ).not.toBeNull();
    const svg = outer.querySelector(
        'div.cms-content-loading-spinner div.spinner svg.spinner__animation',
    );
    expect(svg).not.toBeNull();
    const paths = svg!.querySelectorAll('defs > path');
    const clips = svg!.querySelectorAll('clipPath');
    expect(paths).toHaveLength(2);
    expect(clips).toHaveLength(2);
    const suffix = clips[0].id.slice(maskPrefix.length);
    expect(suffix.length).toBeGreaterThan(0);
    expect(paths[0].id).toBe(`spinner__animation__outline_right_${suffix}`);
    expect(paths[1].id).toBe(`spinner__animation__outline_left_${suffix}`);
    expect(clips[0].id).toBe(`spinner__animation__mask_right_${suffix}`);
    expect(clips[1].id).toBe(`spinner__animation__mask_left_${suffix}`);
    expect(
        svg!
            .querySelector('path.spinner__animation__fill-left')
            ?.getAttribute('clip-path'),
    ).toBe(`url(#spinner__animation__mask_left_${suffix})`);
    expect(
        svg!
            .querySelector('path.spinner__animation__fill-right')
            ?.getAttribute('clip-path'),
    ).toBe(`url(#spinner__animation__mask_right_${suffix})`);
    const outlineIds = [paths[0].id, paths[1].id];
    for (const use of svg!.querySelectorAll('use')) {
        const href = use.getAttribute('href') ?? '';
        expect(outlineIds).toContain(href.replace('#', ''));
        expect(href.startsWith('#')).toBe(true);
    }
});

test('gives each of two spinners its own container class and ids', () => {
    const { container } = render(
        <>
            <Loading containerClass="a" />
            <Loading containerClass="b" />
        </>,
    );
    const outers = Array.from(container.children);
    expect(outers.map((outer) => outer.className)).toEqual(['a', 'b']);
    const [one, two] = outers.map((outer) =>
        outer.querySelector('clipPath')?.id.slice(maskPrefix.length),
    );
    expect(one).not.toBe(two);
});
