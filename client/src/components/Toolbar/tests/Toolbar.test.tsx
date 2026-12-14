import type { MouseEvent } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import Toolbar from '../Toolbar';

const crumbText = 'Files';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

test('renders its children with no back button by default', () => {
    const { container, rerender } = render(
        <Toolbar onBackButtonClick={vi.fn()}>
            <span>{crumbText}</span>
        </Toolbar>,
    );
    const navigation = screen
        .getByText('Files')
        .closest('.toolbar__navigation');
    expect(navigation).not.toBeNull();
    expect(navigation?.classList.contains('fill-width')).toBe(true);
    const root = container.firstElementChild;
    if (!root) {
        throw new Error('The toolbar element was not rendered');
    }
    expect(root.classList.contains('toolbar')).toBe(true);
    expect(root.classList.contains('toolbar--north')).toBe(true);
    expect(screen.queryByRole('button')).toBeNull();
    rerender(
        <Toolbar showBackButton={false} onBackButtonClick={vi.fn()}>
            <span>{crumbText}</span>
        </Toolbar>,
    );
    expect(screen.queryByRole('button')).toBeNull();
});

test('the back button prevents the default and calls the handler', async () => {
    const onBackButtonClick = vi.fn<(e: MouseEvent) => void>();
    const first = render(
        <Toolbar showBackButton onBackButtonClick={onBackButtonClick} />,
    );
    const button = screen.getByRole('button', { name: 'Back' });
    expect(button.classList.contains('toolbar__back-button')).toBe(true);
    expect(button.classList.contains('back-button')).toBe(true);
    await userEvent.setup().click(button);
    expect(onBackButtonClick).toHaveBeenCalledTimes(1);
    expect(onBackButtonClick.mock.calls[0][0].isDefaultPrevented()).toBe(true);
    first.unmount();

    render(<Toolbar showBackButton />);
    expect(fireEvent.click(screen.getByRole('button', { name: 'Back' }))).toBe(
        false,
    );
});
