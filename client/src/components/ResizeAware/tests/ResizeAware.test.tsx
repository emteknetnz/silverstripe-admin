import { act, cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import ResizeAware from '../ResizeAware';

type FakeEntry = { contentRect: { width: number; height: number } };

const childText = 'Child';
const afterText = 'text after';
const innerText = 'Inner';

const describeSize = (width: unknown, height: unknown) =>
    `${String(width)}x${String(height)}`;

class FakeResizeObserver {
    static instances: FakeResizeObserver[] = [];
    callback: (entries: FakeEntry[]) => void;
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
    constructor(callback: (entries: FakeEntry[]) => void) {
        this.callback = callback;
        FakeResizeObserver.instances.push(this);
    }
}

const fire = (instance: FakeResizeObserver, width: number, height: number) => {
    act(() => instance.callback([{ contentRect: { width, height } }]));
};

const describeProps = (props: Record<string, unknown>) =>
    `w=${String(props.width)} h=${String(props.height)} cw=${String(props.cw)} ch=${String(props.ch)}`;

const Size = (props: Record<string, unknown>) => (
    <span>{describeProps(props)}</span>
);

type CustomProps = {
    getRef?: (node: HTMLElement | null) => void;
    width?: number;
    height?: number;
    children?: ReactNode;
};

const Custom = ({ getRef, width, height, children }: CustomProps) => (
    <article ref={getRef}>
        {describeSize(width, height)}
        {children}
    </article>
);

beforeEach(() => {
    FakeResizeObserver.instances = [];
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

test('observes its node with the native ResizeObserver and reports sizes', () => {
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    const onResize = vi.fn();
    const { container } = render(
        <ResizeAware onResize={onResize} className="wrap">
            {({ width, height }: { width?: number; height?: number }) => (
                <span>{describeSize(width, height)}</span>
            )}
        </ResizeAware>,
    );
    expect(FakeResizeObserver.instances).toHaveLength(1);
    const instance = FakeResizeObserver.instances[0];
    expect(instance.observe).toHaveBeenCalledTimes(1);
    expect(instance.observe).toHaveBeenCalledWith(container.firstChild);
    expect(container.firstElementChild?.className).toBe('wrap');
    expect(onResize).toHaveBeenCalledWith({ width: 0, height: 0 });
    fire(instance, 120, 40);
    expect(onResize).toHaveBeenLastCalledWith({ width: 120, height: 40 });
    expect(screen.getByText('120x40')).toBeTruthy();
});

test('disconnects its observer on unmount', () => {
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    const { unmount } = render(
        <ResizeAware>
            <span>{childText}</span>
        </ResizeAware>,
    );
    unmount();
    expect(FakeResizeObserver.instances).toHaveLength(1);
    expect(FakeResizeObserver.instances[0].disconnect).toHaveBeenCalled();
});

test('renders its children and throws nothing without ResizeObserver', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const { container, unmount } = render(
        <ResizeAware component="section" className="outer" data-custom="x">
            <span>{childText}</span>
            {afterText}
        </ResizeAware>,
    );
    expect(screen.getByText(childText)).toBeTruthy();
    const section = container.querySelector('section');
    expect(section).not.toBeNull();
    expect(section?.classList.contains('outer')).toBe(true);
    expect(section?.getAttribute('data-custom')).toBe('x');
    expect(container.textContent).toContain(afterText);
    expect(() => unmount()).not.toThrow();
});

test.each([
    {
        name: 'default prop names',
        props: {},
        expected: 'w=120 h=40 cw=undefined ch=undefined',
    },
    {
        name: 'custom prop names',
        props: { widthPropName: 'cw', heightPropName: 'ch' },
        expected: 'w=undefined h=undefined cw=120 ch=40',
    },
    {
        name: 'onlyEvent',
        props: { onlyEvent: true },
        expected: 'w=undefined h=undefined cw=undefined ch=undefined',
    },
])('passes sizes to element children: $name', ({ props, expected }) => {
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    render(
        <ResizeAware {...props}>
            <Size />
        </ResizeAware>,
    );
    fire(FakeResizeObserver.instances[0], 120, 40);
    expect(screen.getByText(expected)).toBeTruthy();
});

test('passes getRef and the sizes to a custom component', () => {
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    const { container } = render(
        <ResizeAware component={Custom}>
            <span>{innerText}</span>
        </ResizeAware>,
    );
    const instance = FakeResizeObserver.instances[0];
    expect(instance.observe).toHaveBeenCalledWith(
        container.querySelector('article'),
    );
    fire(instance, 120, 40);
    expect(screen.getByText(innerText)).toBeTruthy();
    expect(
        container.querySelector('article')?.textContent?.startsWith('120x40'),
    ).toBe(true);
});
