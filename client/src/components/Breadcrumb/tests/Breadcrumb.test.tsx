import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import Breadcrumb, { Component } from '../Breadcrumb';

afterEach(cleanup);

const find = (container: ParentNode, selector: string): Element => {
    const element = container.querySelector(selector);
    if (!element) {
        throw new Error(`Nothing matches ${selector}`);
    }
    return element;
};

test('the default export renders crumbs with no Redux store, and Component is the same component', () => {
    const crumbs = [
        { text: 'Pages', href: '/admin/pages' },
        { text: 'About us' },
    ];
    const first = render(<Breadcrumb crumbs={crumbs} />);
    expect(
        screen.getByRole('link', { name: 'Pages' }).getAttribute('href'),
    ).toBe('/admin/pages');
    expect(screen.getByRole('heading', { level: 2 }).textContent).toContain(
        'About us',
    );
    first.unmount();
    render(<Component crumbs={crumbs} />);
    expect(
        screen.getByRole('link', { name: 'Pages' }).getAttribute('href'),
    ).toBe('/admin/pages');
    expect(screen.getByRole('heading', { level: 2 }).textContent).toContain(
        'About us',
    );
});

test('converts the crumbs array into links and a last crumb', () => {
    const { container } = render(
        <Component
            crumbs={[
                { text: 'breadcrumb1', href: 'href1' },
                { text: 'breadcrumb2', href: 'href2' },
                {
                    text: 'breadcrumb3',
                    href: 'href3',
                    icon: {
                        className: 'breadcrumb3icon',
                        onClick: vi.fn(),
                    },
                },
            ]}
        />,
    );
    const links = container.querySelectorAll('.breadcrumb__item-title');
    expect(links).toHaveLength(3);
    expect(links[0].textContent).toBe('breadcrumb1');
    expect(links[1].textContent).toBe('breadcrumb2');
    expect(links[2].textContent).toBe('breadcrumb3');
    expect(links[2].parentElement?.classList).toContain(
        'breadcrumb__item--last',
    );
    expect(container.querySelectorAll('.breadcrumb3icon')).toHaveLength(1);
});

test('renders no crumb items when there are no props', () => {
    const { container } = render(<Component />);
    expect(container.querySelectorAll('.breadcrumb__item')).toHaveLength(0);
});

test('can have multiple icons for the last crumb', () => {
    const { container } = render(
        <Component
            crumbs={[
                { text: 'breadcrumb1', href: 'href1' },
                {
                    text: 'breadcrumb2',
                    href: 'href2',
                    icons: [
                        { className: 'breadcrumb2iconA', onClick: vi.fn() },
                        { className: 'breadcrumb2iconB', onClick: vi.fn() },
                    ],
                },
            ]}
        />,
    );
    expect(container.querySelectorAll('.breadcrumb2iconA')).toHaveLength(1);
    expect(container.querySelectorAll('.breadcrumb2iconB')).toHaveLength(1);
});

test('renders its container with the right class names', () => {
    const { container } = render(
        <Component
            crumbs={[{ text: 'home', href: '/' }, { text: 'current' }]}
        />,
    );
    const containerEl = find(container, '.breadcrumb__container');
    expect(containerEl.classList.contains('fill-height')).toBe(true);
    expect(containerEl.classList.contains('flexbox-area-grow')).toBe(true);
});

test('does not render the breadcrumb list when there is only one crumb', () => {
    const { container } = render(
        <Component crumbs={[{ text: 'single-page' }]} />,
    );
    expect(container.querySelector('.breadcrumb__list-container')).toBeNull();
});

test('renders the breadcrumb list when there are two or more crumbs', () => {
    const { container } = render(
        <Component
            crumbs={[{ text: 'home', href: '/' }, { text: 'current' }]}
        />,
    );
    expect(
        container.querySelector('.breadcrumb__list-container'),
    ).not.toBeNull();
    expect(container.querySelector('.breadcrumb')).not.toBeNull();
});

test('renders only the last crumb in the last section', () => {
    const { container } = render(
        <Component
            crumbs={[
                { text: 'breadcrumb1', href: 'href1' },
                { text: 'breadcrumb2', href: 'href2' },
                { text: 'breadcrumb3', href: 'href3' },
            ]}
        />,
    );
    const last = find(container, '.breadcrumb__item--last');
    expect(find(last, 'h2').textContent).toBe('breadcrumb3');
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(
        'breadcrumb3',
    );
});

test('renders a single icon for the last crumb with the icon prop', () => {
    const { container } = render(
        <Component
            crumbs={[
                { text: 'breadcrumb1', href: 'href1' },
                {
                    text: 'breadcrumb2',
                    href: 'href2',
                    icon: { className: 'icon-class' },
                },
            ]}
        />,
    );
    const last = find(container, '.breadcrumb__item--last');
    expect(last.querySelector('.icon-class')).not.toBeNull();
});

test('renders no list items when the crumbs prop is not provided', () => {
    const { container } = render(<Component />);
    expect(container.querySelectorAll('.breadcrumb__item')).toHaveLength(0);
    expect(container.querySelector('.breadcrumb__item--last')).toBeNull();
});

test('renders links with the right href attributes', () => {
    render(
        <Component
            crumbs={[
                { text: 'home', href: '/home' },
                { text: 'about', href: '/about' },
                { text: 'current' },
            ]}
        />,
    );
    expect(
        screen.getByRole('link', { name: 'home' }).getAttribute('href'),
    ).toContain('/home');
    expect(
        screen.getByRole('link', { name: 'about' }).getAttribute('href'),
    ).toContain('/about');
});

test('renders the icon as a button when onClick is provided and nodeName is not specified', () => {
    const { container } = render(
        <Component
            crumbs={[
                { text: 'breadcrumb1', href: 'href1' },
                {
                    text: 'breadcrumb2',
                    href: 'href2',
                    icon: { className: 'custom-icon', onClick: vi.fn() },
                },
            ]}
        />,
    );
    const button = find(container, '.breadcrumb__icon.btn');
    expect(button.tagName.toLowerCase()).toBe('button');
    expect(button.classList.contains('btn-secondary')).toBe(true);
});

test('renders the icon as a span when onClick is not provided', () => {
    const { container } = render(
        <Component
            crumbs={[
                { text: 'breadcrumb1', href: 'href1' },
                {
                    text: 'breadcrumb2',
                    href: 'href2',
                    icon: { className: 'breadcrumb__icon font-icon-home' },
                },
            ]}
        />,
    );
    expect(find(container, '.breadcrumb__icon').tagName.toLowerCase()).toBe(
        'span',
    );
});

test('extracts font-icon classes and renders them separately', () => {
    const { container } = render(
        <Component
            crumbs={[
                { text: 'breadcrumb1', href: 'href1' },
                {
                    text: 'breadcrumb2',
                    href: 'href2',
                    icon: {
                        className:
                            'breadcrumb__icon font-icon-lock other-class',
                    },
                },
            ]}
        />,
    );
    const icon = find(container, '.breadcrumb__icon');
    expect(icon.classList.contains('font-icon-lock')).toBe(false);
    const fontIconSpan = find(icon, '[class*="font-icon-lock"]');
    expect(fontIconSpan.getAttribute('aria-hidden')).toBe('true');
});

test('renders the icon with a tabIndex attribute', () => {
    const { container } = render(
        <Component
            crumbs={[
                { text: 'breadcrumb1', href: 'href1' },
                {
                    text: 'breadcrumb2',
                    href: 'href2',
                    icon: { className: 'icon-class' },
                },
            ]}
        />,
    );
    expect(find(container, '.breadcrumb__icon').getAttribute('tabIndex')).toBe(
        '0',
    );
});

test('calls the icon onClick callback', () => {
    const onClick = vi.fn();
    const { container } = render(
        <Component
            crumbs={[
                { text: 'breadcrumb1', href: 'href1' },
                {
                    text: 'breadcrumb2',
                    href: 'href2',
                    icon: { className: 'clickable-icon', onClick },
                },
            ]}
        />,
    );
    fireEvent.click(find(container, '.breadcrumb__icon'));
    expect(onClick).toHaveBeenCalled();
});

test('renders multiple icons with proper keys', () => {
    const { container } = render(
        <Component
            crumbs={[
                { text: 'breadcrumb1', href: 'href1' },
                {
                    text: 'breadcrumb2',
                    href: 'href2',
                    icons: [
                        { className: 'icon-one' },
                        { className: 'icon-two' },
                        { className: 'icon-three' },
                    ],
                },
            ]}
        />,
    );
    const icons = container.querySelectorAll('.breadcrumb__icon');
    expect(icons).toHaveLength(3);
    expect(icons[0].classList.contains('icon-one')).toBe(true);
    expect(icons[1].classList.contains('icon-two')).toBe(true);
    expect(icons[2].classList.contains('icon-three')).toBe(true);
});

test('renders an empty crumbs array without errors', () => {
    const { container } = render(<Component crumbs={[]} />);
    expect(container.querySelector('.breadcrumb__container')).not.toBeNull();
    expect(container.querySelectorAll('.breadcrumb__item')).toHaveLength(0);
});

test('the back link targets the parent crumb, not the first', () => {
    const onClick = vi.fn((e: { preventDefault: () => void }) =>
        e.preventDefault(),
    );
    render(
        <Component
            crumbs={[
                { text: 'Home', href: '/admin' },
                { text: 'Pages', href: '/admin/pages', onClick },
                { text: 'About us' },
            ]}
        />,
    );
    const back = screen.getByRole('link', { name: 'Back' });
    expect(back.getAttribute('href')).toBe('/admin/pages');
    expect(back.classList.contains('back-button')).toBe(true);
    fireEvent.click(back);
    expect(onClick).toHaveBeenCalledTimes(1);
});

test('the back link targets the first crumb when there are two', () => {
    render(
        <Component
            crumbs={[
                { text: 'Products', href: '/admin/products' },
                { text: 'New' },
            ]}
        />,
    );
    expect(
        screen.getByRole('link', { name: 'Back' }).getAttribute('href'),
    ).toBe('/admin/products');
});

test.each([
    { name: 'one crumb', crumbs: [{ text: 'Products' }] },
    { name: 'an empty array', crumbs: [] },
    { name: 'no crumbs prop', crumbs: undefined },
])('renders no back link with $name', ({ crumbs }) => {
    render(<Component crumbs={crumbs} />);
    expect(screen.queryByRole('link', { name: 'Back' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
});
