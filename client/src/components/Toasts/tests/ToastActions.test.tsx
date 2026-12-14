import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import ToastActionsDefault, {
    ToastAction,
    ToastActions,
} from '../ToastActions';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

test('renders an action with an href as a link', () => {
    render(
        <ToastAction
            label="foo bar"
            href="https://silverstripe.org/"
            dismissed={false}
            onDismiss={vi.fn()}
        />,
    );
    const link = screen.getByRole('link', { name: 'foo bar' });
    expect(link.tagName).toBe('A');
    expect(link.getAttribute('href')).toBe('https://silverstripe.org/');
    expect(link.innerHTML).toBe('foo bar');
    expect(link.classList.contains('toast__action')).toBe(true);
    expect(link.classList.contains('btn-link')).toBe(true);
    expect(screen.queryByRole('button')).toBeNull();
});

test('renders an action without an href as a button that fires, then dismisses, unless dismissed', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const onDismiss = vi.fn();
    const first = render(
        <ToastAction
            label="foo bar"
            dismissed={false}
            onClick={onClick}
            onDismiss={onDismiss}
        />,
    );
    const button = screen.getByRole('button', { name: 'foo bar' });
    expect(button.innerHTML).toBe('foo bar');
    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    first.unmount();

    const noClickDismiss = vi.fn();
    const second = render(
        <ToastAction
            label="foo bar"
            dismissed={false}
            onDismiss={noClickDismiss}
        />,
    );
    await user.click(screen.getByRole('button', { name: 'foo bar' }));
    expect(noClickDismiss).toHaveBeenCalledTimes(1);
    second.unmount();

    const dismissedClick = vi.fn();
    const dismissedDismiss = vi.fn();
    render(
        <ToastAction
            label="foo bar"
            dismissed
            onClick={dismissedClick}
            onDismiss={dismissedDismiss}
        />,
    );
    await user.click(screen.getByRole('button', { name: 'foo bar' }));
    expect(dismissedClick).not.toHaveBeenCalled();
    expect(dismissedDismiss).not.toHaveBeenCalled();
});

test('shows at most two actions, and nothing for none', async () => {
    const onClickA = vi.fn();
    const onClickB = vi.fn();
    const onDismiss = vi.fn();
    const first = render(
        <ToastActions
            dismissed={false}
            onDismiss={onDismiss}
            actions={[
                { label: 'foo bar', href: 'https://silverstripe.org/' },
                { label: 'bar foo', onClick: onClickA },
                { label: 'I will be truncated', onClick: onClickB },
            ]}
        />,
    );
    const links = screen.getAllByRole('link');
    const buttons = screen.getAllByRole('button');
    expect(links).toHaveLength(1);
    expect(links[0].textContent).toBe('foo bar');
    expect(buttons).toHaveLength(1);
    expect(buttons[0].textContent).toBe('bar foo');
    expect(screen.queryByText('I will be truncated')).toBeNull();
    const wrapper = links[0].closest('.toast__actions');
    expect(wrapper).not.toBeNull();
    expect(buttons[0].closest('.toast__actions')).toBe(wrapper);
    await userEvent.setup().click(buttons[0]);
    expect(onClickA).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onClickB).not.toHaveBeenCalled();
    first.unmount();

    const empty = render(
        <ToastActions dismissed={false} onDismiss={vi.fn()} actions={[]} />,
    );
    expect(empty.container.innerHTML).toBe('');
    empty.unmount();

    const omitted = render(
        <ToastActions dismissed={false} onDismiss={vi.fn()} />,
    );
    expect(omitted.container.innerHTML).toBe('');
    expect(ToastActionsDefault).toBe(ToastActions);
    expect(typeof ToastAction).toBe('function');
});
