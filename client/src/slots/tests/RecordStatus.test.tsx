import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import RecordStatus from '../RecordStatus';

afterEach(cleanup);

const slotProps = (record: unknown) => ({ record, values: {}, dirty: false });

test('RecordStatus shows meta.status', () => {
    render(
        <RecordStatus
            {...slotProps({
                ID: 1,
                meta: { className: 'App\\Models\\Product', status: 'draft' },
            })}
        />,
    );
    expect(screen.getByText(/^draft$/i)).toBeTruthy();
    expect(screen.queryByText('Product')).toBeNull();
});

test('RecordStatus shows the short class name when there is no status', () => {
    render(
        <RecordStatus
            {...slotProps({
                ID: 1,
                meta: { className: 'App\\Models\\Product' },
            })}
        />,
    );
    expect(screen.getByText('Product')).toBeTruthy();
    expect(screen.queryByText('App\\Models\\Product')).toBeNull();
});

test('RecordStatus renders nothing for a null record', () => {
    const { container } = render(<RecordStatus {...slotProps(null)} />);
    expect(container.innerHTML).toBe('');
});
