import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { API_URL, ROOT, flush, json } from '../../../../esm/tests/shellHarness';
import { configureApi } from '../../../../lib/api/api';
import { DirtyRegistryProvider } from '../../../../lib/form/dirty';
import ToastsContainer, { ToastsProvider } from '../../../ToastsContainer/ToastsContainer';
import {
  BATCH_OK,
  NOT_FOUND_ROW,
  RECORDED_422,
  ROWS_FIELD,
  patches,
  renderEditable,
  renderGrid,
  replaceText,
  saveButton,
  stubGrid,
  textCell,
  waitForRows,
} from './batchEditHarness';

beforeEach(() => {
  window.history.replaceState(null, '', '/admin/elsewhere?keep=1');
  configureApi({ apiUrl: API_URL, csrfToken: ROOT.csrfToken, baseUrl: ROOT.config.baseUrl });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const ENVELOPE_ROW_2 = { ...RECORDED_422, errors: [{ ...RECORDED_422.errors[0], id: 2 }] };

test('a failed batch save moves focus to the first invalid cell and fills the status element', async () => {
  const envelope = {
    ...RECORDED_422,
    errors: [
      { ...RECORDED_422.errors[0], id: 3 },
      { ...RECORDED_422.errors[1], id: 2 },
    ],
  };
  const calls = stubGrid(() => json(422, envelope));
  await renderEditable();
  await waitForRows(20);
  await replaceText(textCell('Title', 'Row 2'), '');
  await replaceText(textCell('Title', 'Row 3'), '');
  await userEvent.click(saveButton());
  await waitFor(() => expect(document.activeElement).toBe(textCell('Title', 'Row 2')));
  expect(textCell('Title', 'Row 2').getAttribute('aria-invalid')).toBe('true');
  expect(screen.getByRole('status').textContent).toBe('Some fields need attention.');
  expect(patches(calls)).toHaveLength(1);
});

test('a failed save with no cell error moves no focus and leaves the status empty', async () => {
  stubGrid(() => json(404, NOT_FOUND_ROW));
  await renderEditable();
  await waitForRows(20);
  await replaceText(textCell('Title', 'Row 2'), 'Edited 2');
  await userEvent.click(saveButton());
  expect((await screen.findByRole('alert')).textContent).toContain('Row 2: ');
  await flush();
  expect(document.activeElement).toBe(saveButton());
  expect(screen.getByRole('status').textContent).toBe('');
});

test('a good save toasts Saved, and a new save empties the status', async () => {
  let count = 0;
  const calls = stubGrid(() => {
    count += 1;
    return count === 1 ? json(422, ENVELOPE_ROW_2) : json(200, BATCH_OK);
  });
  renderGrid(ROWS_FIELD, (grid) => (
    <ToastsProvider>
      <DirtyRegistryProvider>
        {grid}
        <ToastsContainer />
      </DirtyRegistryProvider>
    </ToastsProvider>
  ));
  await waitForRows(20);
  await replaceText(textCell('Title', 'Row 2'), '');
  await userEvent.click(saveButton());
  await waitFor(() =>
    expect(screen.getByRole('status').textContent).toBe('Some fields need attention.'),
  );
  expect(screen.queryByText('Saved')).toBeNull();
  await replaceText(textCell('Title', 'Row 2'), 'Fixed');
  await userEvent.click(saveButton());
  expect(await screen.findByText('Saved')).toBeTruthy();
  expect(screen.getByRole('status').textContent).toBe('');
  expect(patches(calls)).toHaveLength(2);
});
