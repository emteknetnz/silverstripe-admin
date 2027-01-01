import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import RecordStatusBadge from '../RecordStatusBadge';

afterEach(() => {
  cleanup();
});

test('shows the badge of a status, and follows a new status', () => {
  const view = render(<RecordStatusBadge status="draft" />);
  const show = (status: string | undefined) => view.rerender(<RecordStatusBadge status={status} />);
  expect(screen.getByText('Draft').className).toBe('status-badge status-badge--draft');
  show('published');
  expect(view.container.innerHTML).toBe('');
  show('modified');
  expect(screen.getByText('Modified').className).toBe('status-badge status-badge--modified');
  show(undefined);
  expect(view.container.innerHTML).toBe('');
  show('not_localised');
  expect(screen.getByText('Not localised').className).toBe('status-badge');
});
