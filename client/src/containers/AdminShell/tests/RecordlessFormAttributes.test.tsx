import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { json } from '../../../esm/tests/shellHarness';
import { answer } from './recordHarness';
import {
  button,
  externalAnswers,
  findUrl,
  refusal,
  renderForm,
  stubForm,
  valid,
} from './recordlessHarness';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const URL_A = 'https://example.com/a';

const waitForCalls = (onSubmit: ReturnType<typeof vi.fn>, count: number) =>
  waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(count), { timeout: 100 });

test.each([
  {
    name: 'the attributes of the answer',
    validation: answer({
      values: { Link: URL_A },
      attributes: { href: '[chapter,id=5]', width: 600 },
    }),
    attributes: { href: '[chapter,id=5]', width: 600 },
  },
  { name: 'none in the answer', validation: valid({ Link: URL_A }), attributes: {} },
])('onSubmit gets the values and $name', async ({ validation, attributes }) => {
  await stubForm(externalAnswers(validation));
  const { onSubmit } = renderForm();
  await findUrl();
  await userEvent.click(button('Insert link'));
  await waitForCalls(onSubmit, 1);
  expect(onSubmit.mock.calls).toEqual([[{ Link: URL_A }, attributes]]);
});

test('each submit gives the attributes of its own answer', async () => {
  const replies = [
    refusal({ field: 'Link', value: 'Bad address' }),
    json(200, { values: { Link: 'a' }, attributes: { href: '[chapter,id=5]' } }),
    json(200, { values: { Link: 'b' } }),
  ];
  await stubForm(externalAnswers(() => replies.shift() ?? json(500, {})));
  const { onSubmit } = renderForm();
  await findUrl();
  await userEvent.click(button('Insert link'));
  await screen.findByText('Bad address', {}, { timeout: 100 });
  expect(onSubmit).not.toHaveBeenCalled();
  await userEvent.click(button('Insert link'));
  await waitForCalls(onSubmit, 1);
  await userEvent.click(button('Insert link'));
  await waitForCalls(onSubmit, 2);
  expect(onSubmit.mock.calls).toEqual([
    [{ Link: 'a' }, { href: '[chapter,id=5]' }],
    [{ Link: 'b' }, {}],
  ]);
});
