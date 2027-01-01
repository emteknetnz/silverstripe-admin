import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, expect, test } from 'vitest';
import {
  PAGES,
  ROOT,
  ROUTER_BASE,
  installShell,
  resetShellDom,
  restoreShell,
} from '../../../esm/tests/shellHarness';
import type { Menu } from '../../../contract/types';
import { ApiRootContext } from '../ApiRootContext';
import { ToastsProvider } from '../../ToastsContainer/ToastsContainer';
import { createShellRouter } from '../routes';

beforeEach(resetShellDom);

afterEach(restoreShell);

const SECTION = '/_resources/app/client/dist/sub-path-section.js';

const makeMenu = (): Menu => ({ items: [{ ...PAGES, componentFile: SECTION }] });

type SectionProps = { view: string | null; id: string | null; subPath?: string[] };

const Section = ({ view, id, subPath }: SectionProps) => (
  <p>{JSON.stringify({ view, id, subPath })}</p>
);

const renderAt = (path: string) => {
  installShell(path);
  render(
    <ApiRootContext.Provider value={ROOT}>
      <ToastsProvider>
        <RouterProvider
          router={createShellRouter(makeMenu(), ROUTER_BASE, () =>
            Promise.resolve({ default: Section }),
          )}
          future={{ v7_startTransition: true }}
        />
      </ToastsProvider>
    </ApiRootContext.Provider>,
  );
};

const findSectionText = () => screen.findByText(/^\{"view"/);

const textOf = (view: string | null, id: string | null, subPath: string[]) =>
  JSON.stringify({ view, id, subPath });

test.each([
  { suffix: '', text: textOf(null, null, []) },
  { suffix: 'show', text: textOf('show', null, []) },
  { suffix: 'show/2', text: textOf('show', '2', []) },
  { suffix: 'show/2/', text: textOf('show', '2', []) },
  { suffix: 'show/2/edit/6', text: textOf('show', '2', ['edit', '6']) },
  { suffix: 'show/0/create-folder', text: textOf('show', '0', ['create-folder']) },
])('a section file gets the rest of the URL at "$suffix"', async ({ suffix, text }) => {
  renderAt(`${PAGES.url}${suffix}`);
  expect((await findSectionText()).textContent).toBe(text);
});

test('subPath follows the URL while the section stays', async () => {
  renderAt(`${PAGES.url}show/2/edit/6`);
  expect((await findSectionText()).textContent).toBe(textOf('show', '2', ['edit', '6']));
  fireEvent.click(within(screen.getByRole('navigation')).getByRole('link', { name: PAGES.title }));
  await waitFor(() =>
    expect(screen.getByText(/^\{"view"/).textContent).toBe(textOf(null, null, [])),
  );
});
