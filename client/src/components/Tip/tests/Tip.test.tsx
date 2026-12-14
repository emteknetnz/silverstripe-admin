import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, expect, test, vi } from 'vitest';
import Tip, { TIP_IMPORTANCE_LEVELS, TIP_TYPES, tipShape } from '../Tip';

const baseProps = { content: 'Test content', fieldTitle: 'Test', id: 'test' };

beforeAll(() => {
    // reactstrap's Popover warns about defaultProps once per module load, so the
    // first render would fail whichever test runs it. Take that render here.
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<Tip {...baseProps} />);
    cleanup();
    spy.mockRestore();
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

test('renders an input group button with the lamp icon, muted, and no popover', () => {
    render(<Tip {...baseProps} />);
    const button = screen.getByRole('button', { name: 'Tip for Test' });
    expect(button.id).toBe('test-tip');
    for (const name of [
        'tip',
        'tip--input-group',
        'btn--last',
        'btn-outline-secondary',
        'text-muted',
        'btn',
    ]) {
        expect(button.classList.contains(name)).toBe(true);
    }
    expect(button.classList.contains('tip--title')).toBe(false);
    const spans = button.querySelectorAll('span');
    expect(spans).toHaveLength(1);
    expect(spans[0].className).toBe('btn__icon font-icon-lamp');
    expect(button.textContent).toBe('');
    expect(document.querySelector('.popover')).toBeNull();
    expect(screen.queryByText(baseProps.content)).toBeNull();
});

test('takes an icon, an importance, a type and an extra class', () => {
    const first = render(<Tip {...baseProps} icon="white-question" />);
    const iconButton = screen.getByRole('button', { name: 'Tip for Test' });
    expect(iconButton.querySelector('span')?.className).toBe(
        'btn__icon font-icon-white-question',
    );
    first.unmount();

    const second = render(
        <Tip {...baseProps} importance={TIP_IMPORTANCE_LEVELS.HIGH} />,
    );
    const important = screen.getByRole('button', {
        name: 'Important tip for Test',
    });
    expect(important.classList.contains('text-danger')).toBe(true);
    expect(important.classList.contains('text-muted')).toBe(false);
    second.unmount();

    render(<Tip {...baseProps} type={TIP_TYPES.TITLE} extraClass="my-extra" />);
    const title = screen.getByRole('button', { name: 'Tip for Test' });
    for (const name of ['tip', 'tip--title', 'my-extra']) {
        expect(title.classList.contains(name)).toBe(true);
    }
    for (const name of ['tip--input-group', 'btn--last', 'text-muted']) {
        expect(title.classList.contains(name)).toBe(false);
    }
});

test('exports its constants and tipShape unchanged', () => {
    expect(TIP_TYPES).toEqual({ TITLE: 'title', INPUT_GROUP: 'input-group' });
    expect(TIP_IMPORTANCE_LEVELS).toEqual({ NORMAL: 'normal', HIGH: 'high' });
    expect(Object.keys(tipShape).sort()).toEqual([
        'content',
        'icon',
        'importance',
        'type',
    ]);
    for (const validator of Object.values(tipShape)) {
        expect(typeof validator).toBe('function');
    }
});

test('asks _t for its label', () => {
    const stub = vi.fn((key: string) => `[${key}]`);
    vi.stubGlobal('ss', { i18n: { _t: stub } });
    render(<Tip {...baseProps} />);
    expect(
        screen.getByRole('button', { name: '[Admin.TIP_LABEL]' }),
    ).toBeTruthy();
    expect(stub).toHaveBeenCalledWith(
        'Admin.TIP_LABEL',
        '{description} for {fieldTitle}',
    );
});
