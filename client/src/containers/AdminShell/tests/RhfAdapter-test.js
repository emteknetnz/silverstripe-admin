/* global jest, test, expect */

import React from 'react';
import { render, fireEvent, screen } from '@testing-library/react';
import RhfAdapter from '../RhfAdapter';
import { useField, useFormState } from '../FormContext';

const TitleInput = () => {
  const { value, onChange, isDirty } = useField('Title');
  return (
    <div>
      <input aria-label="Title" value={value} onChange={(event) => onChange(event.target.value)} />
      <span>{isDirty ? 'field dirty' : 'field clean'}</span>
    </div>
  );
};

const Status = () => {
  const { isDirty, dirtyNames } = useFormState();
  return <p>{`${isDirty ? 'form dirty' : 'form clean'}:${dirtyNames.join(',')}`}</p>;
};

const renderForm = () => render(
  <RhfAdapter defaultValues={{ Title: 'Old', MenuTitle: 'Menu' }} onSubmit={jest.fn()}>
    <TitleInput />
    <Status />
  </RhfAdapter>
);

test('RhfAdapter reports a changed field as dirty', async () => {
  renderForm();
  expect(screen.getByText('form clean:')).toBeTruthy();
  expect(screen.getByText('field clean')).toBeTruthy();
  fireEvent.change(screen.getByRole('textbox', { name: 'Title' }), { target: { value: 'New' } });
  expect(await screen.findByText('form dirty:Title')).toBeTruthy();
  expect(screen.getByText('field dirty')).toBeTruthy();
  expect(screen.getByRole('textbox', { name: 'Title' }).value).toBe('New');
});

test('RhfAdapter does not report a field changed and changed back as dirty', async () => {
  renderForm();
  const input = screen.getByRole('textbox', { name: 'Title' });
  fireEvent.change(input, { target: { value: 'New' } });
  await screen.findByText('form dirty:Title');
  fireEvent.change(input, { target: { value: 'Old' } });
  expect(await screen.findByText('form clean:')).toBeTruthy();
  expect(screen.getByText('field clean')).toBeTruthy();
});
