/* global jest, test, expect */

import React from 'react';
import { render, screen } from '@testing-library/react';
import Slot from '../Slot';
import { loadModule } from '../moduleLoader';

const seed = (url, component) => loadModule(url, () => Promise.resolve({ default: component }));

test('Slot renders its components in URL order with the slot props as props', async () => {
  const First = ({ values, dirty }) => <p>{`First ${values.Title} ${dirty ? 'dirty' : 'clean'}`}</p>;
  const Second = () => <p>Second</p>;
  await seed('/t6-first.js', First);
  await seed('/t6-second.js', Second);
  render(
    <Slot
      urls={['/t6-first.js', '/t6-second.js']}
      slotProps={{ record: { ID: 1 }, values: { Title: 'Home' }, dirty: false }}
    />
  );
  const first = await screen.findByText('First Home clean');
  const second = await screen.findByText('Second');
  expect(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test('Slot renders nothing for a component that throws and leaves the other rendered', async () => {
  const Broken = () => {
    throw new Error('Boom');
  };
  const Ok = () => <p>Still here</p>;
  await seed('/t7-broken.js', Broken);
  await seed('/t7-ok.js', Ok);
  const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const { container } = render(<Slot urls={['/t7-broken.js', '/t7-ok.js']} slotProps={{}} />);
    await screen.findByText('Still here');
    expect(container.textContent).toBe('Still here');
    const hasLoggedUrl = spy.mock.calls.some((args) => (
      args.some((arg) => typeof arg === 'string' && arg.includes('/t7-broken.js'))
    ));
    expect(hasLoggedUrl).toBe(true);
  } finally {
    spy.mockRestore();
  }
});

test('Slot with no URLs renders nothing', () => {
  const { container } = render(<Slot urls={[]} slotProps={{}} />);
  expect(container.textContent).toBe('');
});
