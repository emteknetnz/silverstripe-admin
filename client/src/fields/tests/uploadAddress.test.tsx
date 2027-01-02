import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { inTurn, setUpApi } from '../../containers/AdminShell/tests/recordActionsHarness';
import { answer, answerKey, stubApi } from '../../containers/AdminShell/tests/recordHarness';
import { flush, json } from '../../esm/tests/shellHarness';
import type { Submission } from '../../lib/form/context';
import { FormStateProvider } from '../../lib/form/FormStateProvider';
import { useField, useFormState } from '../../lib/form/hooks';
import ApiUploadPicker from '../ApiUploadPicker';
import { getFixtureField } from './fixtureField';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const FILES_URL = '/admin/api/assets/files';
const FIELD_URL = `${FILES_URL}?context%5Brecord%5D=admin%2Ffields-records%2F1&context%5Brelation%5D=Image`;
const FILE = { ID: 2, Title: 'Fields image', meta: { thumbnail: '' } };
const UPLOADED = { ID: 9, Title: 'new-image', meta: { thumbnail: '' } };
const REFUSAL = 'Extension is not allowed';
const RECORDED = getFixtureField('ImageID').field;
const LABEL = 'Image';
const SEND = 'Send';

const refused = () =>
  json(422, {
    status: 'error',
    errors: [{ type: 'error', code: 'validation_failed', value: REFUSAL, id: 0 }],
  });

const uploaded = () => json(201, UPLOADED);

const getPathWithQuery = (url: string) => {
  const { pathname, search } = new URL(url, 'http://x');
  return `${pathname}${search}`;
};

const ImageForm = ({ upload }: { upload: string }) => {
  const { value, onChange, onBlur, error } = useField('ImageID');
  const { submit } = useFormState();
  const { picker } = RECORDED.data;
  const data = {
    ...RECORDED.data,
    picker: picker?.kind === 'upload' ? { ...picker, list: FILES_URL, upload } : picker,
  };
  return (
    <>
      <label htmlFor={RECORDED.id}>{LABEL}</label>
      <ApiUploadPicker
        {...RECORDED}
        data={data}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        message={error}
        readOnly={false}
        describedBy={undefined}
      />
      <button type="button" onClick={() => void submit()}>
        {SEND}
      </button>
    </>
  );
};

const renderImage = (upload: string, post: () => Response | Promise<Response>) => {
  setUpApi();
  const api = stubApi({
    [answerKey('GET', `${FILES_URL}/2`)]: answer(FILE),
    [answerKey('GET', `${FILES_URL}/9`)]: answer(UPLOADED),
    [answerKey('POST', FILES_URL)]: post,
  });
  const onSubmit = vi.fn<(submission: Submission) => Promise<undefined>>(() =>
    Promise.resolve(undefined),
  );
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <FormStateProvider defaultValues={{ ImageID: 2 }} onSubmit={onSubmit}>
        <ImageForm upload={upload} />
      </FormStateProvider>
    </QueryClientProvider>,
  );
  const urlsOf = (method: string) =>
    api.calls.filter((call) => call.method === method).map((call) => getPathWithQuery(call.url));
  return { onSubmit, urlsOf };
};

const chooseFile = () =>
  userEvent.upload(
    screen.getByLabelText<HTMLInputElement>(LABEL),
    new File(['png'], 'new-image.png', { type: 'image/png' }),
  );

const send = async (onSubmit: ReturnType<typeof renderImage>['onSubmit']) => {
  await userEvent.click(screen.getByRole('button', { name: SEND }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  await flush();
};

test.each([
  { address: 'an address with a query', upload: FIELD_URL },
  { address: 'the list address', upload: FILES_URL },
])(
  'the upload picker posts to $address and reads the file at the list address',
  async ({ upload }) => {
    const { onSubmit, urlsOf } = renderImage(upload, uploaded);
    await screen.findByText('Fields image');
    await chooseFile();
    await screen.findByText('new-image');
    await send(onSubmit);
    expect(urlsOf('POST')).toEqual([upload]);
    expect(urlsOf('GET')).toContain(`${FILES_URL}/2`);
    for (const url of urlsOf('GET')) {
      expect([`${FILES_URL}/2`, `${FILES_URL}/9`]).toContain(url);
    }
    expect(onSubmit.mock.calls.map(([submission]) => submission.values.ImageID)).toEqual([9]);
  },
);

test('a second upload after a failed one goes to the same address and works', async () => {
  const { onSubmit, urlsOf } = renderImage(FIELD_URL, inTurn(refused, uploaded));
  await screen.findByText('Fields image');
  await chooseFile();
  await screen.findByText(REFUSAL);
  expect(screen.getByText('Fields image')).toBeTruthy();
  await chooseFile();
  await screen.findByText('new-image');
  await send(onSubmit);
  expect(urlsOf('POST')).toEqual([FIELD_URL, FIELD_URL]);
  expect(screen.queryByText(REFUSAL)).toBeNull();
  expect(onSubmit.mock.calls.map(([submission]) => submission.values.ImageID)).toEqual([9]);
});
