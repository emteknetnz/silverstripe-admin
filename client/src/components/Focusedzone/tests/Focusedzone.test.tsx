import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import Focusedzone from '../Focusedzone';

const firstText = 'first';
const secondText = 'second';
const thirdText = 'third';
const contentText = 'content';

const found = <T,>(value: T | null): T => {
    if (value === null) {
        throw new Error('Expected the element to exist');
    }
    return value;
};

const wrapperOf = () => found(screen.getByText(contentText).parentElement);

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

test('renders one wrapper div with its class and children', () => {
    const { container } = render(
        <Focusedzone onClickOut={vi.fn()} className="custom-class">
            <p>{firstText}</p>
            <div>{secondText}</div>
            <span>{thirdText}</span>
        </Focusedzone>,
    );
    const wrapper = found(screen.getByText(firstText).parentElement);
    expect(wrapper.tagName).toBe('DIV');
    expect(wrapper.className).toBe('custom-class');
    expect(wrapper.children).toHaveLength(3);
    expect(
        Array.from(wrapper.children).map((child) => child.textContent),
    ).toEqual([firstText, secondText, thirdText]);
    expect(wrapper.parentElement).toBe(container);
});

test('className defaults to empty', () => {
    render(
        <Focusedzone onClickOut={vi.fn()}>
            <p>{contentText}</p>
        </Focusedzone>,
    );
    expect(wrapperOf().className).toBe('');
});

test('a click outside calls onClickOut with the click event, every time', async () => {
    const onClickOut = vi.fn((event: MouseEvent) => event);
    render(
        <Focusedzone onClickOut={onClickOut}>
            <p>{contentText}</p>
        </Focusedzone>,
    );
    const user = userEvent.setup();
    await user.click(document.body);
    await user.click(document.body);
    await user.click(document.body);
    expect(onClickOut).toHaveBeenCalledTimes(3);
    expect(onClickOut.mock.calls[0][0].type).toBe('click');
});

test('a click inside, on a child or on the wrapper, does not call onClickOut', async () => {
    const onClickOut = vi.fn((event: MouseEvent) => event);
    render(
        <Focusedzone onClickOut={onClickOut}>
            <p>{contentText}</p>
        </Focusedzone>,
    );
    const user = userEvent.setup();
    await user.click(screen.getByText(contentText));
    await user.click(wrapperOf());
    expect(onClickOut).not.toHaveBeenCalled();
});

test('a click inside resets, so the next click outside calls onClickOut', async () => {
    const onClickOut = vi.fn((event: MouseEvent) => event);
    render(
        <Focusedzone onClickOut={onClickOut}>
            <p>{contentText}</p>
        </Focusedzone>,
    );
    const user = userEvent.setup();
    await user.click(screen.getByText(contentText));
    await user.click(document.body);
    expect(onClickOut).toHaveBeenCalledTimes(1);
});

test('passBackContainer receives the wrapper, and a new callback replaces the old', () => {
    const first = vi.fn();
    const second = vi.fn();
    const onClickOut = vi.fn((event: MouseEvent) => event);
    const { rerender } = render(
        <Focusedzone onClickOut={onClickOut} passBackContainer={first}>
            <p>{contentText}</p>
        </Focusedzone>,
    );
    const wrapper = wrapperOf();
    expect(first).toHaveBeenCalledTimes(1);
    expect(first.mock.calls[0][0]).toBe(wrapper);
    rerender(
        <Focusedzone onClickOut={onClickOut} passBackContainer={second}>
            <p>{contentText}</p>
        </Focusedzone>,
    );
    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledTimes(1);
    expect(second.mock.calls[0][0]).toBe(wrapper);
});

test('renders with no passBackContainer', async () => {
    const onClickOut = vi.fn((event: MouseEvent) => event);
    render(
        <Focusedzone onClickOut={onClickOut}>
            <p>{contentText}</p>
        </Focusedzone>,
    );
    await userEvent.setup().click(document.body);
    expect(screen.getByText(contentText)).toBeTruthy();
    expect(onClickOut).toHaveBeenCalledTimes(1);
});
