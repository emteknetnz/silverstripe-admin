import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DropdownItem } from 'reactstrap';
import { afterEach, expect, test, vi } from 'vitest';
import ActionMenu from '../ActionMenu';

const viewActions = 'View actions';
const itemText = 'Item One';
const firstText = 'First';
const secondText = 'Second';
const thirdText = 'Third';
const gearText = 'Gear';

const found = <T,>(value: T | null): T => {
    if (value === null) {
        throw new Error('Expected the element to exist');
    }
    return value;
};

const stubStrings = () => {
    const stub = vi.fn((key: string) => `[${key}]`);
    vi.stubGlobal('ss', { i18n: { _t: stub } });
    return stub;
};

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

test('renders a closed menu with the default toggle', () => {
    const { container } = render(
        <ActionMenu>
            <DropdownItem>{firstText}</DropdownItem>
            <DropdownItem>{secondText}</DropdownItem>
            <DropdownItem divider />
            <DropdownItem>{thirdText}</DropdownItem>
        </ActionMenu>,
    );
    const toggle = screen.getByRole('button', { name: viewActions });
    expect(toggle.getAttribute('title')).toBe(viewActions);
    for (const name of [
        'action-menu__toggle',
        'btn',
        'btn--no-text',
        'btn--icon-xl',
    ]) {
        expect(toggle.classList.contains(name)).toBe(true);
    }
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    const icon = toggle.querySelector('span.font-icon-dot-3');
    expect(icon?.getAttribute('aria-hidden')).toBe('true');
    const menu = container.querySelector('.action-menu');
    expect(menu).not.toBeNull();
    expect(menu?.classList.contains('show')).toBe(false);
    expect(container.querySelector('.action-menu__dropdown')).not.toBeNull();
    for (const text of ['First', 'Second', 'Third']) {
        expect(screen.getByText(text)).toBeTruthy();
    }
});

test('takes a custom class, toggle classes, toggle children and rest props', () => {
    const { container } = render(
        <ActionMenu
            className="custom-class"
            dropdownToggleClassNames={['custom-toggle', 'extra-class']}
            dropdownToggleChildren={
                <span className="custom-icon">{gearText}</span>
            }
            id="menu-a"
        >
            <DropdownItem>{itemText}</DropdownItem>
        </ActionMenu>,
    );
    const menu = container.querySelector('#menu-a');
    expect(menu).not.toBeNull();
    expect(menu?.classList.contains('action-menu')).toBe(true);
    expect(menu?.classList.contains('custom-class')).toBe(true);
    const toggle = screen.getByRole('button', { name: viewActions });
    expect(toggle.classList.contains('custom-toggle')).toBe(true);
    expect(toggle.classList.contains('extra-class')).toBe(true);
    expect(toggle.classList.contains('action-menu__toggle')).toBe(false);
    expect(toggle.contains(screen.getByText('Gear'))).toBe(true);
    expect(toggle.querySelector('.font-icon-dot-3')).toBeNull();
});

test('dropdownToggleProps and dropdownMenuProps reach the toggle and the menu', () => {
    render(
        <ActionMenu
            dropdownToggleProps={{
                title: 'Custom Title',
                className: 'extra-toggle-class',
            }}
            dropdownToggleClassNames={['custom-toggle']}
            dropdownMenuProps={{ className: 'custom-menu-class' }}
        >
            <DropdownItem>{itemText}</DropdownItem>
        </ActionMenu>,
    );
    const toggle = screen.getByRole('button', { name: viewActions });
    expect(toggle.getAttribute('title')).toBe('Custom Title');
    expect(toggle.classList.contains('extra-toggle-class')).toBe(true);
    expect(
        screen.getByText(itemText).closest('.custom-menu-class'),
    ).not.toBeNull();
});

test('clicking the toggle opens, then closes, and calls toggleCallback each time', async () => {
    const toggleCallback = vi.fn((event: { type: string }) => event);
    const { container } = render(
        <ActionMenu toggleCallback={toggleCallback}>
            <DropdownItem>{itemText}</DropdownItem>
        </ActionMenu>,
    );
    const toggle = screen.getByRole('button', { name: viewActions });
    const menu = found(container.querySelector<HTMLElement>('.action-menu'));
    const user = userEvent.setup();
    await user.click(toggle);
    await waitFor(() => {
        expect(menu.classList.contains('show')).toBe(true);
        expect(toggle.getAttribute('aria-expanded')).toBe('true');
    });
    await user.click(toggle);
    await waitFor(() => {
        expect(menu.classList.contains('show')).toBe(false);
        expect(toggle.getAttribute('aria-expanded')).toBe('false');
    });
    expect(toggleCallback).toHaveBeenCalledTimes(2);
    expect(toggleCallback.mock.calls[0][0].type).toBe('click');
});

test('toggling with no toggleCallback opens the menu without an error', async () => {
    const { container } = render(
        <ActionMenu>
            <DropdownItem>{itemText}</DropdownItem>
        </ActionMenu>,
    );
    await userEvent
        .setup()
        .click(screen.getByRole('button', { name: viewActions }));
    await waitFor(() => {
        expect(
            container.querySelector('.action-menu')?.classList.contains('show'),
        ).toBe(true);
    });
});

test('asks _t for Admin.ACTIONS', () => {
    const stub = stubStrings();
    render(
        <ActionMenu>
            <DropdownItem>{itemText}</DropdownItem>
        </ActionMenu>,
    );
    const toggle = screen.getByRole('button', { name: '[Admin.ACTIONS]' });
    expect(toggle.getAttribute('title')).toBe('[Admin.ACTIONS]');
    expect(stub).toHaveBeenCalledWith('Admin.ACTIONS', viewActions);
});
