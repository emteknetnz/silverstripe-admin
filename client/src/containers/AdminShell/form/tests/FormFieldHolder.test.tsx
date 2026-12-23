/* eslint-disable @typescript-eslint/no-unsafe-type-assertion -- tests build a CastHtml value from a literal */
import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { CastHtml } from '../../../../contract/CastHtml';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import TextField from '../../../../fields/TextField';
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
      {(describedBy) => (
        // eslint-disable-next-line jsx-a11y/control-has-associated-label -- the holder labels it
        <input id={field.id} aria-describedby={describedBy} />
      )}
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
  expect(owner).toBe(input);
});

test('FormFieldHolder shows the message as plain text', () => {
  const { field, title } = getFixtureField('Title');
  const { container } = render(
    <FormFieldHolder id={field.id} title={title} description={null} message="<em>Bad</em> value">
      {(describedBy) => (
        // eslint-disable-next-line jsx-a11y/control-has-associated-label -- the holder labels it
        <input id={field.id} aria-describedby={describedBy} />
      )}
    </FormFieldHolder>,
  );
  expect(screen.getByText('<em>Bad</em> value')).toBeTruthy();
  expect(container.querySelector('em')).toBeNull();
});

test('FormFieldHolder with no title, description or message renders the child alone', () => {
  const { field } = getFixtureField('Title');
  const { container } = render(
    <FormFieldHolder id={field.id} title={null} description={null} message={null}>
      {(describedBy) => (
        // eslint-disable-next-line no-restricted-syntax -- test text, not a user-facing string
        <input id={field.id} aria-label="Bare" aria-describedby={describedBy} />
      )}
    </FormFieldHolder>,
  );
  expect(container.querySelector('label')).toBeNull();
  expect(container.querySelector('[aria-describedby]')).toBeNull();
  expect(screen.getByRole('textbox', { name: 'Bare' })).toBeTruthy();
});

test('FormFieldHolder renders an HTML description as markup and still links it', () => {
  const { field, title } = getFixtureField('Title');
  const { container } = render(
    <FormFieldHolder
      id={field.id}
      title={title}
      description={{ html: '<strong>Shown</strong> in the list' as CastHtml }}
      message={null}
    >
      {(describedBy) => (
        // eslint-disable-next-line jsx-a11y/control-has-associated-label -- the holder labels it
        <input id={field.id} aria-describedby={describedBy} />
      )}
    </FormFieldHolder>,
  );
  const strong = screen.getByText('Shown');
  expect(strong.tagName).toBe('STRONG');
  const described = strong.closest('[id]');
  const id = described?.id ?? '';
  expect(described?.textContent).toBe('Shown in the list');
  expect(id).not.toBe('');
  expect(id).not.toBe(field.id);
  const input = screen.getByLabelText(title);
  const owner = Array.from(container.querySelectorAll('[aria-describedby]')).find((el) =>
    (el.getAttribute('aria-describedby') ?? '').split(/\s+/).includes(id),
  );
  expect(owner).toBeTruthy();
  expect(owner).toBe(input);
});

test('FormFieldHolder renders an HTML title as the label', () => {
  const { field } = getFixtureField('Title');
  render(
    <FormFieldHolder
      id={field.id}
      title={{ html: '<em>Product</em> name' as CastHtml }}
      description={null}
      message={null}
    >
      {(describedBy) => (
        // eslint-disable-next-line jsx-a11y/control-has-associated-label -- the holder labels it
        <input id={field.id} aria-describedby={describedBy} />
      )}
    </FormFieldHolder>,
  );
  expect(screen.getByText('Product').tagName).toBe('EM');
  expect(screen.getByLabelText('Product name').id).toBe(field.id);
});

test('FormFieldHolder shows a rightTitle, as text or as markup', () => {
  const { field, title } = getFixtureField('Title');
  const { container } = render(
    <FormFieldHolder
      id={field.id}
      title={title}
      rightTitle="<b>GBP</b> only"
      description={null}
      message={null}
    >
      {(describedBy) => (
        // eslint-disable-next-line jsx-a11y/control-has-associated-label -- the holder labels it
        <input id={field.id} aria-describedby={describedBy} />
      )}
    </FormFieldHolder>,
  );
  expect(screen.getByText('<b>GBP</b> only')).toBeTruthy();
  expect(container.querySelector('b')).toBeNull();
  cleanup();
  render(
    <FormFieldHolder
      id={field.id}
      title={title}
      rightTitle={{ html: '<b>GBP</b> only' as CastHtml }}
      description={null}
      message={null}
    >
      {(describedBy) => (
        // eslint-disable-next-line jsx-a11y/control-has-associated-label -- the holder labels it
        <input id={field.id} aria-describedby={describedBy} />
      )}
    </FormFieldHolder>,
  );
  expect(screen.getByText('GBP').tagName).toBe('B');
});

const renderTitleField = (description: string | null, message: string | null) => {
  const { field, state, title } = getFixtureField('Title');
  const result = render(
    <FormFieldHolder id={field.id} title={title} description={description} message={message}>
      {(describedBy) => (
        <TextField
          {...field}
          value={state.value}
          onChange={vi.fn()}
          onBlur={vi.fn()}
          message={message}
          readOnly={false}
          describedBy={describedBy}
        />
      )}
    </FormFieldHolder>,
  );
  return { ...result, field, input: screen.getByRole('textbox', { name: title }) };
};

test("FormFieldHolder describes an invalid field's input by its message element", () => {
  const { field, input } = renderTitleField(null, 'Title is required');
  const messageEl = screen.getByText('Title is required');
  expect(messageEl.id).not.toBe('');
  expect(messageEl.id).not.toBe(field.id);
  expect(input.getAttribute('aria-describedby')).toBe(messageEl.id);
});

test('FormFieldHolder describes the input by both the description and the message', () => {
  const { field, input } = renderTitleField('Shown in the list', 'Title is required');
  const ids = [screen.getByText('Shown in the list').id, screen.getByText('Title is required').id];
  ids.forEach((id) => {
    expect(id).not.toBe('');
    expect(id).not.toBe(field.id);
  });
  expect(ids[0]).not.toBe(ids[1]);
  expect((input.getAttribute('aria-describedby') ?? '').split(' ').sort()).toEqual(ids.sort());
});

test('FormFieldHolder of one control has no group role and no description of its own', () => {
  const { container, input } = renderTitleField('Shown in the list', 'Title is required');
  expect(screen.queryByRole('group')).toBeNull();
  expect(Array.from(container.querySelectorAll('[aria-describedby]'))).toEqual([input]);
});
