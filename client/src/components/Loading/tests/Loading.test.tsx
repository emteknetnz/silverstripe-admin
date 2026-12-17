import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import Loading from '../Loading';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const maskPrefix = 'spinner__animation__mask_right_';

const loadingText = 'Loading...';

const spinnerOf = (status: HTMLElement) => {
    const svg = status.querySelector('svg');
    if (!svg) {
        throw new Error('The status element holds no spinner');
    }
    return svg;
};

test('keeps its SVG ids stable across a re-render', () => {
    const { rerender } = render(<Loading />);
    const first = spinnerOf(screen.getByRole('status')).querySelector(
        'clipPath',
    )?.id;
    rerender(<Loading />);
    const second = spinnerOf(screen.getByRole('status')).querySelector(
        'clipPath',
    )?.id;
    expect(second).toBe(first);
    expect(first?.startsWith(maskPrefix)).toBe(true);
});

test('renders the spinner in the default container class with consistent ids', () => {
    render(<Loading />);
    const status = screen.getByRole('status');
    expect(status.closest('.flexbox-area-grow')).not.toBeNull();
    const svg = spinnerOf(status);
    const paths = svg.querySelectorAll('defs > path');
    const clips = svg.querySelectorAll('clipPath');
    expect(paths).toHaveLength(2);
    expect(clips).toHaveLength(2);
    const suffix = clips[0].id.slice(maskPrefix.length);
    expect(suffix.length).toBeGreaterThan(0);
    expect(paths[0].id).toBe(`spinner__animation__outline_right_${suffix}`);
    expect(paths[1].id).toBe(`spinner__animation__outline_left_${suffix}`);
    expect(clips[0].id).toBe(`spinner__animation__mask_right_${suffix}`);
    expect(clips[1].id).toBe(`spinner__animation__mask_left_${suffix}`);
    const clipPaths = Array.from(svg.querySelectorAll('path[clip-path]')).map(
        (path) => path.getAttribute('clip-path'),
    );
    expect(clipPaths).toContain(
        `url(#spinner__animation__mask_left_${suffix})`,
    );
    expect(clipPaths).toContain(
        `url(#spinner__animation__mask_right_${suffix})`,
    );
    const outlineIds = [paths[0].id, paths[1].id];
    for (const use of svg.querySelectorAll('use')) {
        const href = use.getAttribute('href') ?? '';
        expect(outlineIds).toContain(href.replace('#', ''));
        expect(href.startsWith('#')).toBe(true);
    }
});

test('gives each of two spinners its own container class and ids', () => {
    render(
        <>
            <Loading containerClass="a" />
            <Loading containerClass="b" />
        </>,
    );
    const statuses = screen.getAllByRole('status');
    expect(statuses).toHaveLength(2);
    expect(
        statuses.map((status) => status.closest('.a, .b')?.className),
    ).toEqual(['a', 'b']);
    const [one, two] = statuses.map((status) =>
        spinnerOf(status)
            .querySelector('clipPath')
            ?.id.slice(maskPrefix.length),
    );
    expect(one).not.toBe(two);
});

test('is a status region with a visually hidden label', () => {
    render(<Loading />);
    expect(screen.getAllByRole('status')).toHaveLength(1);
    const status = screen.getByRole('status');
    const label = within(status).getByText(loadingText);
    expect(label.classList.contains('visually-hidden')).toBe(true);
    expect(status.closest('.flexbox-area-grow')).not.toBeNull();
});

test('asks _t for Admin.LOADING', () => {
    const stub = vi.fn((key: string) => `[${key}]`);
    vi.stubGlobal('ss', { i18n: { _t: stub } });
    render(<Loading />);
    expect(
        within(screen.getByRole('status')).getByText('[Admin.LOADING]'),
    ).toBeTruthy();
    expect(stub).toHaveBeenCalledWith('Admin.LOADING', loadingText);
});
