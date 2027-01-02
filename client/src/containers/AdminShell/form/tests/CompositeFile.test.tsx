/* eslint-disable no-restricted-syntax -- test text in the probe components */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect, type ReactNode } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { expectConsole } from '../../../../../../../../../tests/setup/console-guard';
import type { FormField, FormSchemaAnswer } from '../../../../contract/types';
import { readFixture } from '../../../../contract/tests/readFixture';
import { flush } from '../../../../esm/tests/shellHarness';
import { FormStateProvider } from '../../../../lib/form/FormStateProvider';
import type { SubmitResult, Submission } from '../../../../lib/form/context';
import { useFieldValue } from '../../../../lib/form/hooks';
import type { Importer, LoadedModule } from '../../../../lib/modules/moduleLoader';
import { buildDefaultValues } from '../recordValues';
import { SchemaForm } from '../SchemaForm';
import { QueryHost, Submit, fieldImporter } from './formHarness';

afterEach(cleanup);

const CLASS = 'SilverStripe\\AssetAdmin\\Forms\\ProportionConstraintField';
const CONTAINER_ID = 'Form_ApiForm_forms_editor-image_Dimensions';

const findByName = (fields: FormField[], name: string): FormField | undefined => {
  for (const field of fields) {
    const found = field.name === name ? field : findByName(field.children ?? [], name);
    if (found) {
      return found;
    }
  }
  return undefined;
};

type Changes = {
  componentFile?: string;
  schemaData?: Record<string, unknown>;
  stateData?: Record<string, unknown>;
};

const readImageAnswer = ({ componentFile, schemaData, stateData }: Changes): FormSchemaAnswer => {
  const answer = structuredClone(readFixture<FormSchemaAnswer>('form-schema.editor-image'));
  const container = findByName(answer.schema.fields, 'Dimensions');
  if (!container) {
    throw new Error('The fixture has no Dimensions field');
  }
  container.componentFile = componentFile;
  if (schemaData) {
    container.data = schemaData;
  }
  for (const entry of answer.state.fields) {
    if (entry.name === 'Dimensions' && stateData) {
      entry.data = stateData;
    }
    if (entry.name === 'Width') {
      entry.value = 600;
    }
    if (entry.name === 'Height') {
      entry.value = 400;
    }
  }
  return answer;
};

const importerFor =
  (url: string, load: () => Promise<LoadedModule>): Importer =>
  (asked) =>
    asked === url ? load() : fieldImporter(asked);

const giving = (component: unknown) => () => Promise.resolve({ default: component });

const renderForm = (
  answer: FormSchemaAnswer,
  importer: Importer,
  result: SubmitResult = undefined,
) => {
  const defaultValues = buildDefaultValues(answer);
  const onSubmit = vi.fn<(submission: Submission) => Promise<SubmitResult>>(() =>
    Promise.resolve(result),
  );
  const element = (next: FormSchemaAnswer) => (
    <QueryHost>
      <FormStateProvider defaultValues={defaultValues} onSubmit={onSubmit}>
        <SchemaForm schema={next} importer={importer} />
        <Submit />
        <button type="button">
          {/* eslint-disable-next-line react/jsx-no-literals -- test text */}
          {'Beside'}
        </button>
      </FormStateProvider>
    </QueryHost>
  );
  const view = render(element(answer));
  return { onSubmit, rerender: (next: FormSchemaAnswer) => view.rerender(element(next)) };
};

const findInput = (name: string) => screen.findByRole<HTMLInputElement>('spinbutton', { name });

const findCaption = () => screen.findByRole<HTMLInputElement>('textbox', { name: 'Caption' });

const findRegion = () => screen.findByRole('region', { name: 'Size probe' });

const typeInto = async (input: HTMLInputElement, value: string) => {
  await userEvent.click(input);
  fireEvent.change(input, { target: { value } });
};

const send = async (onSubmit: ReturnType<typeof renderForm>['onSubmit']) => {
  await userEvent.click(screen.getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  return onSubmit.mock.calls[0][0];
};

const SizeProbe = ({
  name,
  id,
  component,
  fieldClass,
  data,
  children,
}: Record<string, unknown> & { children?: ReactNode }) => (
  <section aria-label="Size probe">
    <output aria-label="Probe props">
      {JSON.stringify({ name, id, component, fieldClass, data })}
    </output>
    {children}
  </section>
);

test('a container with a componentFile renders that file around its fields', async () => {
  const url = '/test/composite/size-props.js';
  const answer = readImageAnswer({
    componentFile: url,
    schemaData: { onlySchema: 1, both: 'schema' },
    stateData: { both: 'state', ratio: 1.5 },
  });
  renderForm(answer, importerFor(url, giving(SizeProbe)));
  const region = await findRegion();
  const width = await within(region).findByRole('spinbutton', { name: 'Width' });
  const height = await within(region).findByRole('spinbutton', { name: 'Height' });
  const caption = await findCaption();
  const props: unknown = JSON.parse(
    within(region).getByRole('status', { name: 'Probe props' }).textContent ?? '',
  );
  expect(props).toEqual({
    name: 'Dimensions',
    id: CONTAINER_ID,
    component: 'ProportionConstraintField',
    fieldClass: CLASS,
    data: { onlySchema: 1, both: 'state', ratio: 1.5 },
  });
  const inside = within(region).getAllByRole('spinbutton');
  expect(inside).toHaveLength(2);
  expect(inside[0]).toBe(width);
  expect(inside[1]).toBe(height);
  expect(region.contains(caption)).toBe(false);
});

test('the fields are usable while the file loads, and keep what was typed when it arrives', async () => {
  const url = '/test/composite/size-slow.js';
  let resolve: (loaded: LoadedModule) => void = () => {};
  const pending = new Promise<LoadedModule>((done) => {
    resolve = done;
  });
  const { onSubmit } = renderForm(
    readImageAnswer({ componentFile: url }),
    importerFor(url, () => pending),
  );
  const width = await findInput('Width');
  await findInput('Height');
  const caption = await findCaption();
  await waitFor(() => expect(screen.queryByText('Loading...')).toBeNull());
  expect(screen.queryByRole('region', { name: 'Size probe' })).toBeNull();
  await typeInto(width, '321');
  await userEvent.click(caption);
  await act(async () => {
    resolve({ default: SizeProbe });
    await pending;
  });
  const region = await findRegion();
  const moved = await within(region).findByRole<HTMLInputElement>('spinbutton', { name: 'Width' });
  expect(moved.value).toBe('321');
  expect(document.activeElement).toBe(caption);
  const submission = await send(onSubmit);
  expect(submission.values.Width).toBe(321);
  expect(submission.values.Height).toBe(400);
});

const ThrowsAtOnce = (): never => {
  throw new Error('size boom');
};

const ThrowsAtTyped = ({ children }: { children?: ReactNode }) => {
  if (useFieldValue('Width') === 321) {
    throw new Error('size boom');
  }
  return <section aria-label="Size probe">{children}</section>;
};

const escapeText = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test.each([
  {
    name: 'the file fails to import',
    file: 'size-rejects.js',
    load: (): Promise<LoadedModule> => Promise.reject(new Error('no such file')),
    rendersFirst: false,
  },
  {
    name: 'the component throws on its first render',
    file: 'size-throws.js',
    load: giving(ThrowsAtOnce),
    rendersFirst: false,
  },
  {
    name: 'the component throws on a later render',
    file: 'size-throws-later.js',
    load: giving(ThrowsAtTyped),
    rendersFirst: true,
  },
])(
  'a container shows its fields with their edits when $name',
  async ({ file, load, rendersFirst }) => {
    const url = `/test/composite/${file}`;
    const [fileText, classText] = [escapeText(file), escapeText(CLASS)];
    expectConsole(
      'error',
      new RegExp(`${fileText}[\\s\\S]*${classText}|${classText}[\\s\\S]*${fileText}`),
    );
    expectConsole('error', /The above error occurred/);
    const { onSubmit } = renderForm(
      readImageAnswer({ componentFile: url }),
      importerFor(url, load),
    );
    await findInput('Width');
    if (rendersFirst) {
      await findRegion();
    } else {
      await flush();
    }
    await typeInto(await findInput('Width'), '321');
    await flush();
    expect((await findInput('Width')).value).toBe('321');
    expect((await findInput('Height')).value).toBe('400');
    expect(screen.queryByText(/failed to load/)).toBeNull();
    const submission = await send(onSubmit);
    expect(submission.values.Width).toBe(321);
    expect(submission.values.Height).toBe(400);
    expect(await findCaption()).toBeTruthy();
  },
);

test('an error on a field of the container shows on that field, inside the component', async () => {
  const url = '/test/composite/size-error.js';
  const message = 'Enter 1 or more.';
  const { onSubmit } = renderForm(
    readImageAnswer({ componentFile: url }),
    importerFor(url, giving(SizeProbe)),
    {
      errors: [{ type: 'error', code: 'validation_failed', value: message, field: 'Width', id: 0 }],
    },
  );
  const region = await findRegion();
  await within(region).findByRole('spinbutton', { name: 'Width' });
  await within(region).findByRole('spinbutton', { name: 'Height' });
  await send(onSubmit);
  const shown = await within(region).findByText(message);
  expect(screen.getAllByText(message)).toHaveLength(1);
  const width = within(region).getByRole('spinbutton', { name: 'Width' });
  expect(width.getAttribute('aria-invalid')).toBe('true');
  const describedBy = (width.getAttribute('aria-describedby') ?? '').split(' ');
  expect(describedBy.some((id) => document.getElementById(id)?.contains(shown))).toBe(true);
  const height = within(region).getByRole('spinbutton', { name: 'Height' });
  expect(height.getAttribute('aria-invalid')).toBe('false');
});

test('a new state gives the component its new data without a new mount', async () => {
  const url = '/test/composite/size-ratio.js';
  let mounts = 0;
  const RatioProbe = ({ data, children }: { data: { ratio: number }; children?: ReactNode }) => {
    useEffect(() => {
      mounts += 1;
    }, []);
    return (
      <section aria-label="Size probe">
        <output aria-label="Probe ratio">{JSON.stringify(data.ratio)}</output>
        {children}
      </section>
    );
  };
  const { rerender } = renderForm(
    readImageAnswer({ componentFile: url, stateData: { ratio: 1.5 } }),
    importerFor(url, giving(RatioProbe)),
  );
  const region = await findRegion();
  const width = await within(region).findByRole('spinbutton', { name: 'Width' });
  await within(region).findByRole('spinbutton', { name: 'Height' });
  const ratio = within(region).getByRole('status', { name: 'Probe ratio' });
  expect(ratio.textContent).toBe('1.5');
  await userEvent.click(width);
  rerender(readImageAnswer({ componentFile: url, stateData: { ratio: 2 } }));
  await waitFor(() =>
    expect(screen.getByRole('status', { name: 'Probe ratio' }).textContent).toBe('2'),
  );
  expect(mounts).toBe(1);
  expect(screen.getByRole('spinbutton', { name: 'Width' })).toBe(width);
  expect(document.activeElement).toBe(width);
});

const setContainerFiles = (fields: FormField[], url: string) => {
  fields.forEach((field) => {
    if (field.children) {
      field.componentFile = url;
      setContainerFiles(field.children, url);
    }
  });
};

test('the known containers and the tabs never import a file', async () => {
  const url = '/test/composite/known.js';
  const answer = structuredClone(readFixture<FormSchemaAnswer>('form-schema.fields-record-edit'));
  setContainerFiles(answer.schema.fields, url);
  const asked: string[] = [];
  renderForm(answer, (requested) => {
    asked.push(requested);
    return requested === url ? Promise.resolve({ default: () => null }) : fieldImporter(requested);
  });
  await userEvent.click(await screen.findByRole('tab', { name: 'Kinds' }));
  await screen.findByRole('textbox', { name: 'Code' });
  await screen.findByRole('textbox', { name: 'Supplier' });
  await flush();
  expect(asked).not.toContain(url);
  expect(screen.getByRole('group', { name: 'Codes' }).tagName).toBe('FIELDSET');
  expect(screen.getByRole('group', { name: 'Delivery' }).tagName).toBe('FIELDSET');
  expect(screen.getByRole('button', { name: 'More details' }).getAttribute('aria-expanded')).toBe(
    'false',
  );
});

test('a container with no file renders its fields alone', async () => {
  renderForm(readImageAnswer({}), fieldImporter);
  expect(await findInput('Width')).toBeTruthy();
  expect(await findInput('Height')).toBeTruthy();
  await flush();
  expect(screen.queryByText(/failed to load/)).toBeNull();
});

test('a layout entry with children and a file renders nothing in the form', async () => {
  const url = '/test/composite/layout.js';
  const asked: string[] = [];
  renderForm(
    readImageAnswer({ componentFile: url, schemaData: { layout: { area: 5 } } }),
    (requested) => {
      asked.push(requested);
      return requested === url
        ? Promise.resolve({ default: () => null })
        : fieldImporter(requested);
    },
  );
  await findCaption();
  await flush();
  expect(screen.queryByRole('spinbutton', { name: 'Width' })).toBeNull();
  expect(asked).not.toContain(url);
});
