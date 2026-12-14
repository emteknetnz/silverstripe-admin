import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import CircularLoading from '../CircularLoading';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const indicator = (container: HTMLElement) =>
    container.querySelector<HTMLElement>('.ss-circular-loading-indicator');

test('renders one div with the default class and a 6em size', () => {
    const { container } = render(<CircularLoading />);
    expect(
        container.querySelectorAll('.ss-circular-loading-indicator'),
    ).toHaveLength(1);
    const element = indicator(container)!;
    expect(element.tagName).toBe('DIV');
    expect(element.className).toBe('ss-circular-loading-indicator');
    expect(element.style.height).toBe('6em');
    expect(element.style.width).toBe('6em');
});

test('takes a size', () => {
    const { container } = render(<CircularLoading size="10em" />);
    const element = indicator(container)!;
    expect(element.style.height).toBe('10em');
    expect(element.style.width).toBe('10em');
});

test('can be displayed as block', () => {
    const { container } = render(<CircularLoading block />);
    const element = indicator(container)!;
    expect(element.classList.contains('ss-circular-loading-indicator')).toBe(
        true,
    );
    expect(
        element.classList.contains('ss-circular-loading-indicator--block'),
    ).toBe(true);
});

test('is not block when block is false', () => {
    const { container } = render(<CircularLoading block={false} />);
    expect(
        container.querySelector('.ss-circular-loading-indicator--block'),
    ).toBeNull();
});

test('keeps all three classes with block and a custom class', () => {
    const { container } = render(
        <CircularLoading block className="custom-loader" />,
    );
    const element = indicator(container)!;
    for (const name of [
        'ss-circular-loading-indicator',
        'ss-circular-loading-indicator--block',
        'custom-loader',
    ]) {
        expect(element.classList.contains(name)).toBe(true);
    }
});

test('allows several extra classes', () => {
    const { container } = render(
        <CircularLoading className="loader loader-active" />,
    );
    const element = indicator(container)!;
    expect(element.classList.contains('loader')).toBe(true);
    expect(element.classList.contains('loader-active')).toBe(true);
});

test('combines size and block', () => {
    const { container } = render(<CircularLoading size="12em" block />);
    const element = indicator(container)!;
    expect(element.style.height).toBe('12em');
    expect(element.style.width).toBe('12em');
    expect(
        element.classList.contains('ss-circular-loading-indicator--block'),
    ).toBe(true);
});
