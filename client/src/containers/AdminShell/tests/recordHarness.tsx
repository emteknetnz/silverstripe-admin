import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ComponentProps, ReactNode } from 'react';
import { vi } from 'vitest';
import type { FormField, FormSchemaAnswer } from '../../../contract/types';
import { API_URL, ROOT, json, urlOf } from '../../../esm/tests/shellHarness';
import { configureApi } from '../../../lib/api/api';
import { useDirtyRegistry, DirtyRegistryProvider } from '../../../lib/form/dirty';
import { loadModule } from '../../../lib/modules/moduleLoader';
import ToastsContainer, { ToastsProvider } from '../../ToastsContainer/ToastsContainer';
import { fieldImporter } from '../form/tests/formHarness';
import { FormEditScreen } from '../FormEditScreen';
import { RECORD, answerKey, collectFiles, pathOf, type Answers } from './recordFixtures';

export * from './recordFixtures';

type RecordedCall = { method: string; path: string; url: string; headers: Headers; body: unknown };

/** Stubs fetch with answers keyed by method and path, and records each call */
export const stubApi = (answers: Answers) => {
  const calls: RecordedCall[] = [];
  const fetchMock = vi.fn<typeof fetch>((input, init) => {
    const method = init?.method ?? 'GET';
    const url = urlOf(input);
    const path = pathOf(url);
    const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    calls.push({ method, path, url, headers: new Headers(init?.headers), body });
    const reply = answers[answerKey(method, path)];
    return Promise.resolve(reply ? reply() : json(404, { status: 'error', errors: [] }));
  });
  vi.stubGlobal('fetch', fetchMock);
  return {
    calls,
    callsTo: (method: string, url: string) =>
      calls.filter((call) => call.method === method && call.path === pathOf(url)),
  };
};

export const defer = () => {
  let release: (response: Response) => void = () => {};
  const pending = new Promise<Response>((resolve) => {
    release = resolve;
  });
  return { pending, release };
};

const noSlotImporter = () => Promise.resolve({ default: () => null });

/** Puts the field files of a schema in the module cache, which jsdom cannot import by URL */
export const seedFieldFiles = async (...answers: FormSchemaAnswer[]) => {
  const urls = answers.flatMap((item) => collectFiles(item.schema.fields));
  await Promise.all(urls.map((url) => loadModule(url, fieldImporter)));
  await Promise.all(
    (RECORD.meta.slots?.['form-top'] ?? []).map((url) => loadModule(url, noSlotImporter)),
  );
};

/** Puts an extension object in the module cache under a URL a record's meta can name */
export const seedExtension = async (url: string, extension: Record<string, unknown>) => {
  await loadModule(url, () => Promise.resolve({ default: extension }));
};

export const RegistryProbe = () => {
  const text = useDirtyRegistry().isDirty ? 'registry dirty' : 'registry clean';
  return <p>{text}</p>;
};

/** A host's list query under a key; it shows how many times the list was read */
export const makeListProbe = (key: readonly unknown[]) => {
  let count = 0;
  const ListProbe = () => {
    const { data } = useQuery({
      queryKey: key,
      queryFn: () => {
        count += 1;
        return Promise.resolve(count);
      },
    });
    return <p>{['list reads', data ?? 0].join(' ')}</p>;
  };
  return ListProbe;
};

export const renderEdit = (props: ComponentProps<typeof FormEditScreen>, extra?: ReactNode) => {
  configureApi({ apiUrl: API_URL, csrfToken: ROOT.csrfToken, baseUrl: ROOT.config.baseUrl });
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ToastsProvider>
        <DirtyRegistryProvider>
          <FormEditScreen {...props} />
          <ToastsContainer />
          {extra}
        </DirtyRegistryProvider>
      </ToastsProvider>
    </QueryClientProvider>,
  );
};

export const findField = (fields: FormField[], name: string): FormField | undefined => {
  for (const field of fields) {
    if (field.name === name) {
      return field;
    }
    const found = findField(field.children ?? [], name);
    if (found) {
      return found;
    }
  }
  return undefined;
};

/** A copy of an answer whose Main tab has one more text leaf, a copy of Title under another name */
export const withExtraField = (
  source: FormSchemaAnswer,
  extra: { name: string; title: string; value: unknown },
): FormSchemaAnswer => {
  const copy = structuredClone(source);
  const main = findField(copy.schema.fields, 'Main');
  const title = findField(copy.schema.fields, 'Title');
  const titleState = copy.state.fields.find((entry) => entry.name === 'Title');
  if (!main?.children || !title || !titleState) {
    throw new Error('The fixture has no Main tab holding Title');
  }
  const id = `${title.id}_${extra.name}`;
  main.children.push({ ...title, name: extra.name, id, title: extra.title });
  copy.state.fields.push({ ...titleState, name: extra.name, id, value: extra.value });
  return copy;
};
