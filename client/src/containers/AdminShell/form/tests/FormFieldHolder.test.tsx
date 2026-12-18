import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { FormFieldHolder } from '../FormFieldHolder';

afterEach(cleanup);

test('FormFieldHolder labels its child and links the description and the message', () => {
  const { field, title } = getFixtureField('Title');
  const { container } = render(
    <FormFieldHolder
      id={field.id}
      title={title}
      description="Shown in the list"
      message="Title is required"
    >
      {/* eslint-disable-next-line jsx-a11y/control-has-associated-label -- the holder labels it */}
      <input id={field.id} />
    </FormFieldHolder>,
  );
  const input = screen.getByLabelText(title);
  expect(input.id).toBe(field.id);
  expect(container.querySelector('label')?.getAttribute('for')).toBe(field.id);
  const ids = ['Shown in the list', 'Title is required'].map(
    (text) => screen.getByText(text).closest('[id]')?.id ?? '',
  );
  ids.forEach((id) => {
    expect(id).not.toBe('');
    expect(id).not.toBe(field.id);
  });
  const owner = Array.from(container.querySelectorAll('[aria-describedby]')).find((el) => {
    const tokens = (el.getAttribute('aria-describedby') ?? '').split(/\s+/);
    return ids.every((id) => tokens.includes(id));
  });
  expect(owner).toBeTruthy();
  expect(owner === input || owner?.contains(input)).toBe(true);
});

test('FormFieldHolder shows the message as plain text', () => {
  const { field, title } = getFixtureField('Title');
  const { container } = render(
    <FormFieldHolder id={field.id} title={title} description={null} message="<em>Bad</em> value">
      {/* eslint-disable-next-line jsx-a11y/control-has-associated-label -- the holder labels it */}
      <input id={field.id} />
    </FormFieldHolder>,
  );
  expect(screen.getByText('<em>Bad</em> value')).toBeTruthy();
  expect(container.querySelector('em')).toBeNull();
});

test('FormFieldHolder with no title, description or message renders the child alone', () => {
  const { field } = getFixtureField('Title');
  const { container } = render(
    <FormFieldHolder id={field.id} title={null} description={null} message={null}>
      {/* eslint-disable-next-line no-restricted-syntax -- test text, not a user-facing string */}
      <input id={field.id} aria-label="Bare" />
    </FormFieldHolder>,
  );
  expect(container.querySelector('label')).toBeNull();
  expect(container.querySelector('[aria-describedby]')).toBeNull();
  expect(screen.getByRole('textbox', { name: 'Bare' })).toBeTruthy();
});
