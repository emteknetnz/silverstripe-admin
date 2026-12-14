import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import Badge, { statuses } from '../Badge';

afterEach(() => {
    cleanup();
});

test('renders nothing when the status is empty', () => {
    const first = render(<Badge status={null} message="" className="" />);
    expect(first.container.firstChild).toBeNull();
    first.unmount();
    const second = render(<Badge status="" message="" className="" />);
    expect(second.container.firstChild).toBeNull();
});

test('renders a span with the default classes when only message is given', () => {
    const first = render(<Badge message="Test" />);
    const element = screen.getByText('Test');
    expect(element.tagName).toBe('SPAN');
    expect(element.className).toBe(
        'rounded-pill badge badge-default text-bg-default',
    );
    first.unmount();
    render(<Badge message="Test" status={undefined} />);
    const second = screen.getByText('Test');
    expect(second.tagName).toBe('SPAN');
    expect(second.className).toBe(
        'rounded-pill badge badge-default text-bg-default',
    );
});

test('combines the status, the custom classes and the inverted colour class', () => {
    const first = render(
        <Badge
            status="success"
            message="Hello world"
            className="customclass"
        />,
    );
    expect(screen.getByText('Hello world').className).toBe(
        'customclass badge badge-success text-bg-success',
    );
    first.unmount();
    const second = render(
        <Badge status="warning" message="Inverted" inverted />,
    );
    const inverted = screen.getByText('Inverted');
    expect(inverted.className).toBe(
        'rounded-pill badge badge-warning text-bg-warning--inverted',
    );
    expect(inverted.classList.contains('text-bg-warning')).toBe(false);
    second.unmount();
    const third = render(<Badge status="info" message="Normal" />);
    expect(screen.getByText('Normal').className).toBe(
        'rounded-pill badge badge-info text-bg-info',
    );
    third.unmount();
    render(
        <Badge
            status="danger"
            message="Combined"
            className="custom-badge extra"
            inverted
        />,
    );
    expect(screen.getByText('Combined').className).toBe(
        'custom-badge extra badge badge-danger text-bg-danger--inverted',
    );
});

test('accepts every exported status', () => {
    expect(statuses).toEqual([
        'default',
        'info',
        'success',
        'warning',
        'danger',
        'primary',
        'secondary',
    ]);
    statuses.forEach((status) => {
        const { unmount } = render(
            <Badge status={status} message={`${status} badge`} />,
        );
        const element = screen.getByText(`${status} badge`);
        expect(element.classList.contains(`badge-${status}`)).toBe(true);
        expect(element.classList.contains(`text-bg-${status}`)).toBe(true);
        unmount();
    });
});

test('renders a string message', () => {
    render(<Badge status="primary" message="String message" />);
    expect(screen.getByText('String message').textContent).toBe(
        'String message',
    );
});

test('renders an element message inside the badge span', () => {
    const text = 'Element message';
    render(<Badge status="danger" message={<strong>{text}</strong>} />);
    const element = screen.getByText('Element message');
    expect(element.tagName).toBe('STRONG');
    expect(element.parentElement?.tagName).toBe('SPAN');
    expect(element.parentElement?.classList.contains('badge')).toBe(true);
});

test('renders a numeric message', () => {
    render(<Badge status="warning" message={42} />);
    expect(screen.getByText('42').classList.contains('badge')).toBe(true);
});

test('renders an empty badge for an empty message', () => {
    const { container } = render(<Badge status="secondary" message="" />);
    const element = container.firstElementChild;
    expect(element?.tagName).toBe('SPAN');
    expect(element?.classList.contains('badge')).toBe(true);
    expect(element?.textContent).toBe('');
});

test('renders a badge when there is no message', () => {
    const { container } = render(<Badge status="info" />);
    const element = container.firstElementChild;
    expect(element?.tagName).toBe('SPAN');
    expect(element?.classList.contains('badge')).toBe(true);
});
