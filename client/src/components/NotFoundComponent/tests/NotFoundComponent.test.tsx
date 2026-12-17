import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import NotFoundComponent from '../NotFoundComponent';

const phpClass = 'SilverStripe\\Forms\\TextField';
const productTitle = 'Product title';
const fallback =
    'The component here ({component}) failed to load, there is a chance that you may lose data when saving due to this.';
const sentence = (component: string) =>
    `The component here (${component}) failed to load, there is a chance that you may lose data when saving due to this.`;

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

test('names the PHP class and shows the title', () => {
    render(<NotFoundComponent className={phpClass} title={productTitle} />);
    expect(screen.getByRole('alert').textContent).toBe(sentence(phpClass));
    expect(screen.getByText(productTitle)).toBeTruthy();
});

test('still names itemName for the old loader', () => {
    render(<NotFoundComponent itemName="MyItemName" />);
    expect(screen.getByRole('alert').textContent).toBe(sentence('MyItemName'));
});

test('prefers itemName over className', () => {
    render(<NotFoundComponent itemName="MyItemName" className={phpClass} />);
    const text = screen.getByRole('alert').textContent ?? '';
    expect(text).toContain('(MyItemName)');
    expect(text).not.toContain('TextField');
});

test('keeps the value in a hidden input only when it has a name', () => {
    const { container, unmount } = render(
        <NotFoundComponent className={phpClass} name="Title" value="Widget" />,
    );
    const input = container.querySelector<HTMLInputElement>(
        'input[type="hidden"][name="Title"]',
    );
    expect(input).not.toBeNull();
    expect(input?.value).toBe('Widget');
    unmount();
    const second = render(
        <NotFoundComponent className={phpClass} value="Widget" />,
    );
    expect(second.container.querySelector('input')).toBeNull();
});

test('asks _t for Admin.NOT_FOUND_COMPONENT and fills the component', () => {
    const stub = vi.fn(() => 'Missing {component}');
    vi.stubGlobal('ss', { i18n: { _t: stub } });
    render(<NotFoundComponent className={phpClass} />);
    expect(screen.getByRole('alert').textContent).toBe(`Missing ${phpClass}`);
    expect(stub).toHaveBeenCalledWith('Admin.NOT_FOUND_COMPONENT', fallback);
});
