import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import CircularLoading from '../CircularLoading';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const loadingText = 'Loading...';

const indicator = (): HTMLElement => {
    const status = screen.getByRole('status');
    return status.closest<HTMLElement>('[style]') ?? status;
};

test('renders one div with the default class and a 6em size', () => {
    render(<CircularLoading />);
    expect(screen.getAllByRole('status')).toHaveLength(1);
    const element = indicator();
    expect(element.tagName).toBe('DIV');
    expect(element.className).toBe('ss-circular-loading-indicator');
    expect(element.style.height).toBe('6em');
    expect(element.style.width).toBe('6em');
});

test('takes a size', () => {
    render(<CircularLoading size="10em" />);
    const element = indicator();
    expect(element.style.height).toBe('10em');
    expect(element.style.width).toBe('10em');
});

test('can be displayed as block', () => {
    render(<CircularLoading block />);
    const element = indicator();
    expect(element.classList.contains('ss-circular-loading-indicator')).toBe(
        true,
    );
    expect(
        element.classList.contains('ss-circular-loading-indicator--block'),
    ).toBe(true);
});

test('is not block when block is false', () => {
    render(<CircularLoading block={false} />);
    expect(
        indicator().classList.contains('ss-circular-loading-indicator--block'),
    ).toBe(false);
});

test('keeps all three classes with block and a custom class', () => {
    render(<CircularLoading block className="custom-loader" />);
    const element = indicator();
    for (const name of [
        'ss-circular-loading-indicator',
        'ss-circular-loading-indicator--block',
        'custom-loader',
    ]) {
        expect(element.classList.contains(name)).toBe(true);
    }
});

test('allows several extra classes', () => {
    render(<CircularLoading className="loader loader-active" />);
    const element = indicator();
    expect(element.classList.contains('loader')).toBe(true);
    expect(element.classList.contains('loader-active')).toBe(true);
});

test('combines size and block', () => {
    render(<CircularLoading size="12em" block />);
    const element = indicator();
    expect(element.style.height).toBe('12em');
    expect(element.style.width).toBe('12em');
    expect(
        element.classList.contains('ss-circular-loading-indicator--block'),
    ).toBe(true);
});

test('is a status region with a visually hidden label', () => {
    render(<CircularLoading />);
    expect(screen.getAllByRole('status')).toHaveLength(1);
    const label = within(screen.getByRole('status')).getByText(loadingText);
    expect(label.classList.contains('visually-hidden')).toBe(true);
});

test('asks _t for Admin.LOADING', () => {
    const stub = vi.fn((key: string) => `[${key}]`);
    vi.stubGlobal('ss', { i18n: { _t: stub } });
    render(<CircularLoading />);
    expect(
        within(screen.getByRole('status')).getByText('[Admin.LOADING]'),
    ).toBeTruthy();
    expect(stub).toHaveBeenCalledWith('Admin.LOADING', loadingText);
});
