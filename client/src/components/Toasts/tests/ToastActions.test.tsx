import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { expectConsole } from '../../../../../../../../tests/setup/console-guard';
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
                {
                    name: 'link',
                    label: 'foo bar',
                    href: 'https://silverstripe.org/',
                },
                { name: 'first', label: 'bar foo', onClick: onClickA },
                {
                    name: 'second',
                    label: 'I will be truncated',
                    onClick: onClickB,
                },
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

test('keys its actions by name, so two actions with the same label both render', () => {
    const a = vi.fn();
    const b = vi.fn();
    render(
        <ToastActions
            dismissed={false}
            onDismiss={vi.fn()}
            actions={[
                { name: 'retry-a', label: 'Retry', onClick: a },
                { name: 'retry-b', label: 'Retry', onClick: b },
            ]}
        />,
    );
    const buttons = screen.getAllByRole('button', { name: 'Retry' });
    expect(buttons).toHaveLength(2);
    fireEvent.click(buttons[1]);
    expect(b).toHaveBeenCalledTimes(1);
    expect(a).not.toHaveBeenCalled();
});

test('does not accept an action without a name', () => {
    expectConsole('error', /unique "key" prop/);
    render(
        <ToastActions
            dismissed={false}
            onDismiss={vi.fn()}
            // @ts-expect-error an action needs a name
            actions={[{ label: 'No name' }]}
        />,
    );
    expect(screen.getByRole('button', { name: 'No name' })).toBeTruthy();
});
