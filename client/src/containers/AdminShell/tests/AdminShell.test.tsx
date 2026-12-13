import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { AdminShell } from '../AdminShell';

test('AdminShell rendered alone shows one empty main and marks nothing', () => {
    render(<AdminShell />);
    const mains = screen.getAllByRole('main');
    expect(mains).toHaveLength(1);
    expect(mains[0]?.textContent).toBe('');
    expect(document.querySelector('[data-ss-ready]')).toBeNull();
});
