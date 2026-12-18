import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { DirtyRegistryProvider, useDirtyRegistry, useReportDirty } from '../dirty';

afterEach(cleanup);

const Report = ({ id, isDirty }: { id: string; isDirty: boolean }) => {
  useReportDirty(id, isDirty);
  return null;
};

const RegistryProbe = ({ ids = ['a'] }: { ids?: string[] }) => {
  const { isDirty, clear } = useDirtyRegistry();
  return (
    <>
      <p>{isDirty ? 'registry dirty' : 'registry clean'}</p>
      {ids.map((id) => (
        <button key={id} type="button" onClick={() => clear(id)}>
          {['clear', id].join(' ')}
        </button>
      ))}
    </>
  );
};

const single = (isDirty: boolean) => (
  <DirtyRegistryProvider>
    <Report id="a" isDirty={isDirty} />
    <RegistryProbe />
  </DirtyRegistryProvider>
);

const pair = (isPageDirty: boolean, isBlockDirty: boolean) => (
  <DirtyRegistryProvider>
    <Report id="page" isDirty={isPageDirty} />
    <Report id="block" isDirty={isBlockDirty} />
    <RegistryProbe />
  </DirtyRegistryProvider>
);

test('one dirty form makes the registry dirty and a clean one does not', () => {
  const { rerender } = render(single(false));
  expect(screen.getByText('registry clean')).toBeTruthy();
  rerender(single(true));
  expect(screen.getByText('registry dirty')).toBeTruthy();
  rerender(single(false));
  expect(screen.getByText('registry clean')).toBeTruthy();
});

test('the registry stays dirty while either of two forms is dirty', () => {
  const { rerender } = render(pair(true, false));
  expect(screen.getByText('registry dirty')).toBeTruthy();
  rerender(pair(true, true));
  expect(screen.getByText('registry dirty')).toBeTruthy();
  rerender(pair(false, true));
  expect(screen.getByText('registry dirty')).toBeTruthy();
  rerender(pair(false, false));
  expect(screen.getByText('registry clean')).toBeTruthy();
});

test('an unmounted form no longer counts', () => {
  const { rerender } = render(
    <DirtyRegistryProvider>
      <Report id="a" isDirty />
      <Report id="b" isDirty={false} />
      <RegistryProbe />
    </DirtyRegistryProvider>,
  );
  expect(screen.getByText('registry dirty')).toBeTruthy();
  rerender(
    <DirtyRegistryProvider>
      <Report id="b" isDirty={false} />
      <RegistryProbe />
    </DirtyRegistryProvider>,
  );
  expect(screen.getByText('registry clean')).toBeTruthy();
});

test('clear clears one entry only', async () => {
  const user = userEvent.setup();
  render(
    <DirtyRegistryProvider>
      <Report id="a" isDirty />
      <Report id="b" isDirty />
      <RegistryProbe ids={['a', 'b']} />
    </DirtyRegistryProvider>,
  );
  await user.click(screen.getByRole('button', { name: 'clear a' }));
  expect(screen.getByText('registry dirty')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'clear b' }));
  expect(screen.getByText('registry clean')).toBeTruthy();
});

test('a cleared form that becomes dirty again reports again', async () => {
  const user = userEvent.setup();
  const { rerender } = render(single(true));
  await user.click(screen.getByRole('button', { name: 'clear a' }));
  expect(screen.getByText('registry clean')).toBeTruthy();
  rerender(single(false));
  expect(screen.getByText('registry clean')).toBeTruthy();
  rerender(single(true));
  expect(screen.getByText('registry dirty')).toBeTruthy();
});

test('outside a provider both hooks do nothing', async () => {
  const user = userEvent.setup();
  render(
    <>
      <Report id="a" isDirty />
      <RegistryProbe />
    </>,
  );
  expect(screen.getByText('registry clean')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'clear a' }));
  expect(screen.getByText('registry clean')).toBeTruthy();
});
