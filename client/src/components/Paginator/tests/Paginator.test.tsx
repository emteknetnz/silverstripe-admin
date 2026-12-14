import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { Component as Paginator } from '../Paginator';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const title = 'Files';

const baseProps = () => ({
    totalItems: 10,
    maxItemsPerPage: 5,
    currentPage: 1,
    onChangePage: vi.fn(),
});

test('lists every page and reports the chosen one as a number', async () => {
    const props = baseProps();
    render(<Paginator {...props} />);
    const select = screen.getByRole<HTMLSelectElement>('combobox', {
        name: 'Current page, currently 1 of 2',
    });
    expect(select.value).toBe('1');
    const options = screen.getAllByRole<HTMLOptionElement>('option');
    expect(options.map((o) => o.textContent)).toEqual(['1', '2']);
    expect(options.map((o) => o.value)).toEqual(['1', '2']);
    await userEvent.setup().selectOptions(select, '2');
    expect(props.onChangePage).toHaveBeenCalledTimes(1);
    expect(props.onChangePage).toHaveBeenCalledWith(2);
});

test('shows only Next on the first page and moves to page 2', async () => {
    const props = baseProps();
    render(<Paginator {...props} />);
    expect(screen.queryByRole('button', { name: 'Previous' })).toBeNull();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Next' }));
    expect(props.onChangePage).toHaveBeenCalledTimes(1);
    expect(props.onChangePage).toHaveBeenCalledWith(2);
});

test('shows only Previous on the last page and moves back one page', async () => {
    const props = { ...baseProps(), currentPage: 2 };
    render(<Paginator {...props} />);
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
    await userEvent
        .setup()
        .click(screen.getByRole('button', { name: 'Previous' }));
    expect(props.onChangePage).toHaveBeenCalledTimes(1);
    expect(props.onChangePage).toHaveBeenCalledWith(1);
});

test('shows both buttons and the page count on a middle page', () => {
    render(<Paginator {...baseProps()} currentPage={2} totalItems={11} />);
    expect(screen.getByRole('button', { name: 'Previous' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Next' })).toBeTruthy();
    const select = screen.getByRole<HTMLSelectElement>('combobox', {
        name: 'Current page, currently 2 of 3',
    });
    expect(select.value).toBe('2');
    expect(screen.getAllByRole('option')).toHaveLength(3);
    expect(screen.getByRole('navigation').textContent).toContain('/ 3');
});

test('labels the navigation, with the title when given', () => {
    const first = render(<Paginator {...baseProps()} />);
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toBeTruthy();
    first.unmount();
    render(<Paginator {...baseProps()} title={title} />);
    expect(
        screen.getByRole('navigation', { name: 'Pagination for Files' }),
    ).toBeTruthy();
});

test('asks _t for every string with its key', () => {
    vi.stubGlobal('ss', {
        i18n: {
            _t: (key: string, fallback: string) => `${key}|${fallback}`,
        },
    });
    const first = render(
        <Paginator
            {...baseProps()}
            currentPage={2}
            totalItems={11}
            title={title}
        />,
    );
    expect(
        screen.getByRole('navigation', {
            name: 'Admin.PAGINATION_FOR_TITLE|Pagination for Files',
        }),
    ).toBeTruthy();
    expect(
        screen.getByRole('combobox', {
            name: 'Admin.CURRENT_PAGE_CURRENTLY|Current page, currently 2 of 3',
        }),
    ).toBeTruthy();
    expect(
        screen.getByRole('button', { name: 'Admin.PREVIOUS|Previous' }),
    ).toBeTruthy();
    expect(
        screen.getByRole('button', { name: 'Admin.NEXT|Next' }),
    ).toBeTruthy();
    first.unmount();
    render(<Paginator {...baseProps()} />);
    expect(
        screen.getByRole('navigation', {
            name: 'Admin.PAGINATION|Pagination',
        }),
    ).toBeTruthy();
});
