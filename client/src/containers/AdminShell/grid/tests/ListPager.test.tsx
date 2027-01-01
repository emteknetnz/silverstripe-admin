/* eslint-disable no-restricted-syntax -- test text, not a user-facing string */
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { ListPager } from '../ListPager';

afterEach(() => {
  cleanup();
});

const getButton = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });

const readLine = () => screen.queryByText(/^Showing /)?.textContent ?? null;

test.each([
  {
    name: 'the first page',
    page: { offset: 0, total: 45, pageSize: 20, itemCount: 20 },
    isPreviousOff: true,
    isNextOff: false,
    line: 'Showing 1 to 20 of 45',
  },
  {
    name: 'a middle page',
    page: { offset: 20, total: 45, pageSize: 20, itemCount: 20 },
    isPreviousOff: false,
    isNextOff: false,
    line: 'Showing 21 to 40 of 45',
  },
  {
    name: 'the last page',
    page: { offset: 40, total: 45, pageSize: 20, itemCount: 5 },
    isPreviousOff: false,
    isNextOff: true,
    line: 'Showing 41 to 45 of 45',
  },
  {
    name: 'a full last page',
    page: { offset: 20, total: 40, pageSize: 20, itemCount: 20 },
    isPreviousOff: false,
    isNextOff: true,
    line: 'Showing 21 to 40 of 40',
  },
  {
    name: 'one page',
    page: { offset: 0, total: 2, pageSize: 20, itemCount: 2 },
    isPreviousOff: true,
    isNextOff: true,
    line: 'Showing 1 to 2 of 2',
  },
  {
    name: 'no item',
    page: { offset: 0, total: 0, pageSize: 20, itemCount: 0 },
    isPreviousOff: true,
    isNextOff: true,
    line: null,
  },
])('the pager shows its buttons and line on $name', ({ page, isPreviousOff, isNextOff, line }) => {
  render(<ListPager {...page} onPage={vi.fn()} />);
  expect(getButton('Previous').disabled).toBe(isPreviousOff);
  expect(getButton('Next').disabled).toBe(isNextOff);
  expect(readLine()).toBe(line);
});

test.each([
  { button: 'Next', offset: 20, total: 45, pageSize: 20, asked: 40 },
  { button: 'Previous', offset: 20, total: 45, pageSize: 20, asked: 0 },
  { button: 'Next', offset: 50, total: 220, pageSize: 50, asked: 100 },
  { button: 'Previous', offset: 100, total: 220, pageSize: 50, asked: 50 },
  { button: 'Previous', offset: 10, total: 45, pageSize: 20, asked: 0 },
])(
  '$button from offset $offset in pages of $pageSize asks for offset $asked',
  async ({ button, offset, total, pageSize, asked }) => {
    const onPage = vi.fn();
    render(
      <ListPager
        offset={offset}
        total={total}
        pageSize={pageSize}
        itemCount={pageSize}
        onPage={onPage}
      />,
    );
    await userEvent.click(getButton(button));
    expect(onPage.mock.calls).toEqual([[asked]]);
  },
);

const PagerHost = ({ total }: { total: number }) => {
  const [offset, setOffset] = useState(0);
  return (
    <>
      <input aria-label="Other" />
      <ListPager
        offset={offset}
        total={total}
        pageSize={20}
        itemCount={Math.min(20, total - offset)}
        onPage={setOffset}
      />
    </>
  );
};

test('the focus goes to the other button only when the clicked one becomes disabled', async () => {
  render(<PagerHost total={45} />);
  await userEvent.click(getButton('Next'));
  expect(document.activeElement).toBe(getButton('Next'));
  await userEvent.click(getButton('Next'));
  expect(getButton('Next').disabled).toBe(true);
  expect(document.activeElement).toBe(getButton('Previous'));
  await userEvent.click(getButton('Previous'));
  expect(document.activeElement).toBe(getButton('Previous'));
  await userEvent.click(getButton('Previous'));
  expect(getButton('Previous').disabled).toBe(true);
  expect(document.activeElement).toBe(getButton('Next'));
});

test('a new total changes the line and the buttons, and takes no focus', async () => {
  const view = render(<PagerHost total={40} />);
  await userEvent.click(getButton('Next'));
  expect(document.activeElement).toBe(getButton('Previous'));
  const other = screen.getByRole('textbox', { name: 'Other' });
  other.focus();
  view.rerender(<PagerHost total={41} />);
  expect(getButton('Next').disabled).toBe(false);
  expect(readLine()).toMatch(/of 41$/);
  expect(document.activeElement).toBe(other);
  view.rerender(<PagerHost total={40} />);
  expect(getButton('Next').disabled).toBe(true);
  expect(readLine()).toMatch(/of 40$/);
  expect(document.activeElement).toBe(other);
});
