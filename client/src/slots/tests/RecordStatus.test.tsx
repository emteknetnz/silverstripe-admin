import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { readFixture } from '../../contract/tests/readFixture';
import type { ApiRecord } from '../../contract/types';
import RecordStatus from '../RecordStatus';

afterEach(cleanup);

const RECORD = readFixture<ApiRecord>('record.fields-record');
const CLASS_NAME = String(RECORD.meta.className);
const SHORT_NAME = CLASS_NAME.split('\\').pop() ?? '';

const slotProps = (record: unknown) => ({ record, values: {}, dirty: false });

test('RecordStatus shows meta.status', () => {
  render(<RecordStatus {...slotProps({ ...RECORD, meta: { ...RECORD.meta, status: 'draft' } })} />);
  expect(screen.getByText(/^draft$/i)).toBeTruthy();
  expect(screen.queryByText(SHORT_NAME)).toBeNull();
});

test('RecordStatus shows the short class name when there is no status', () => {
  render(<RecordStatus {...slotProps(RECORD)} />);
  expect(screen.getByText(SHORT_NAME)).toBeTruthy();
  expect(screen.queryByText(CLASS_NAME)).toBeNull();
});

test('RecordStatus renders nothing for a null record', () => {
  const { container } = render(<RecordStatus {...slotProps(null)} />);
  expect(container.innerHTML).toBe('');
});

test.each([
  { status: 'draft', label: 'Draft' },
  { status: 'modified', label: 'Modified' },
  { status: 'published', label: 'Published' },
  { status: 'not_localised', label: 'Not localised' },
])('RecordStatus labels the status $status as $label', ({ status, label }) => {
  render(<RecordStatus {...slotProps({ ...RECORD, meta: { ...RECORD.meta, status } })} />);
  expect(screen.getByText(label)).toBeTruthy();
});
