import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import Tip, { TIP_IMPORTANCE_LEVELS, TIP_TYPES } from '../Tip';

const baseProps = { content: 'Test content', fieldTitle: 'Test', id: 'test' };

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('renders an input group button with the lamp icon, muted, and no popover', () => {
  render(<Tip {...baseProps} />);
  const button = screen.getByRole('button', { name: 'Tip for Test' });
  expect(button.id).toBe('test-tip');
  for (const name of [
    'tip',
    'tip--input-group',
    'btn--last',
    'btn-outline-secondary',
    'text-muted',
    'btn',
  ]) {
    expect(button.classList.contains(name)).toBe(true);
  }
  expect(button.classList.contains('tip--title')).toBe(false);
  const spans = button.querySelectorAll('span');
  expect(spans).toHaveLength(1);
  expect(spans[0].className).toBe('btn__icon font-icon-lamp');
  expect(button.textContent).toBe('');
  expect(document.querySelector('.popover')).toBeNull();
  expect(screen.queryByText(baseProps.content)).toBeNull();
});

test('takes an icon, an importance, a type and an extra class', () => {
  const first = render(<Tip {...baseProps} icon="white-question" />);
  const iconButton = screen.getByRole('button', { name: 'Tip for Test' });
  expect(iconButton.querySelector('span')?.className).toBe('btn__icon font-icon-white-question');
  first.unmount();

  const second = render(<Tip {...baseProps} importance={TIP_IMPORTANCE_LEVELS.HIGH} />);
  const important = screen.getByRole('button', {
    name: 'Important tip for Test',
  });
  expect(important.classList.contains('text-danger')).toBe(true);
  expect(important.classList.contains('text-muted')).toBe(false);
  second.unmount();

  render(<Tip {...baseProps} type={TIP_TYPES.TITLE} extraClass="my-extra" />);
  const title = screen.getByRole('button', { name: 'Tip for Test' });
  for (const name of ['tip', 'tip--title', 'my-extra']) {
    expect(title.classList.contains(name)).toBe(true);
  }
  for (const name of ['tip--input-group', 'btn--last', 'text-muted']) {
    expect(title.classList.contains(name)).toBe(false);
  }
});

test('exports its constants unchanged', () => {
  expect(TIP_TYPES).toEqual({ TITLE: 'title', INPUT_GROUP: 'input-group' });
  expect(TIP_IMPORTANCE_LEVELS).toEqual({ NORMAL: 'normal', HIGH: 'high' });
});

test('asks _t for its label', () => {
  const stub = vi.fn((key: string) => `[${key}]`);
  vi.stubGlobal('ss', { i18n: { _t: stub } });
  render(<Tip {...baseProps} />);
  expect(screen.getByRole('button', { name: '[Admin.TIP_LABEL]' })).toBeTruthy();
  expect(stub).toHaveBeenCalledWith('Admin.TIP_LABEL', '{description} for {fieldTitle}');
});

const openTip = async () => {
  render(<Tip {...baseProps} />);
  fireEvent.click(screen.getByRole('button', { name: 'Tip for Test' }));
  await screen.findByText('Test content');
  return document.querySelector<HTMLElement>('.popover');
};

test('an opened tip popover carries the Bootstrap 5 placement class', async () => {
  const popover = await openTip();
  expect(popover).not.toBeNull();
  expect(popover?.classList.contains('bs-popover-auto')).toBe(true);
});

test('an opened tip popover sits 8px from its button', async () => {
  const popover = await openTip();
  await waitFor(() => expect(popover?.style.transform).toBe('translate(0px, -8px)'));
});
