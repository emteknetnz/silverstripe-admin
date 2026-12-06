/* global jest, test, expect */

import React from 'react';
import { render, screen } from '@testing-library/react';
import TextField from 'components/TextField/TextField';
import RhfAdapter from '../RhfAdapter';
import SchemaForm from '../SchemaForm';
import { schema, state, defaultValues } from './fixtures';

test('SchemaForm renders a text field and a multi-row text area from a schema', () => {
  render(
    <RhfAdapter defaultValues={defaultValues} onSubmit={jest.fn()}>
      <SchemaForm schema={schema} state={state} getFieldComponent={() => TextField} />
    </RhfAdapter>
  );
  const title = screen.getByLabelText('Title');
  expect(title.tagName).toBe('INPUT');
  expect(title.value).toBe('Hello');
  const content = screen.getByLabelText('Content');
  expect(content.tagName).toBe('TEXTAREA');
  expect(content.getAttribute('rows')).toBe('20');
  expect(content.value).toBe('<p>Body</p>');
  expect(screen.getAllByRole('textbox')).toHaveLength(2);
});
