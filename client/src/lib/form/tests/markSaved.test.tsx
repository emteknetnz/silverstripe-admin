import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { FormStateProvider } from '../FormStateProvider';
import { ReactHookFormAdapter } from '../ReactHookFormAdapter';
import { TanstackFormAdapter } from '../TanstackFormAdapter';
import { DEFAULTS, Status, SUBMIT, TextInput, change, click, expectValue, see } from './harness';

afterEach(cleanup);

test.each([
  { library: 'React Hook Form', adapter: ReactHookFormAdapter },
  { library: 'TanStack Form', adapter: TanstackFormAdapter },
])(
  'markSaved moves the saved values and keeps typed values and errors in $library',
  async (row) => {
    render(
      <FormStateProvider
        adapter={row.adapter}
        defaultValues={{ ...DEFAULTS }}
        onSubmit={(submission, markSaved) => {
          markSaved({ Title: submission.values.Title });
          return Promise.resolve({
            errors: [{ type: 'error', id: 1, field: 'Description', value: 'Too short' }],
          });
        }}
      >
        <TextInput name="Title" />
        <TextInput name="Description" />
        <Status />
      </FormStateProvider>,
    );
    change('Title', 'New');
    change('Description', 'Edited');
    click(SUBMIT);
    await see('Description error: Too short');
    await see('form dirty:Description');
    expectValue('Title', 'New');
    expectValue('Description', 'Edited');
    await see('Title clean');
    change('Title', 'Old');
    await see('form dirty:Description,Title');
    expect(await see('Title dirty')).toBeTruthy();
  },
);
