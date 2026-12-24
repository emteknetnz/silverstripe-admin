import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { readFixture } from '../../../contract/tests/readFixture';
import type { ApiRecord, FormSchemaAnswer } from '../../../contract/types';
import { getFixtureField } from '../../../fields/tests/fixtureField';
import {
  API_URL,
  NOT_FOUND,
  PAGES,
  ROOT,
  ROUTER_BASE,
  installShell,
  json,
  resetShellDom,
  restoreShell,
  urlOf,
} from '../../../esm/tests/shellHarness';
import {
  RECORD,
  answer,
  answerKey,
  pathOf,
  seedFreshFieldFiles,
  type Answers,
} from './recordFixtures';

beforeEach(resetShellDom);

afterEach(restoreShell);

const SELF = readFixture<FormSchemaAnswer>('form-schema.security-member-self');
const FIRST_NAME = getFixtureField('FirstName', 'form-schema.security-member-self').title;
const SURNAME = getFixtureField('Surname', 'form-schema.security-member-self').title;
const PROFILE_PATH = `${ROUTER_BASE}/myprofile`;
const memberUrl = (id: number) => `${API_URL}/framework/members/${id}`;
const MEMBER_URL = memberUrl(ROOT.config.member.id);

const memberRecord = (
  id: number,
  names: { FirstName: string; Surname: string; title: string },
): ApiRecord => ({
  ...RECORD,
  ID: id,
  FirstName: names.FirstName,
  Surname: names.Surname,
  Email: 'ada@example.com',
  meta: { ...RECORD.meta, title: names.title, can: { edit: true, delete: true } },
});

const MEMBER = memberRecord(ROOT.config.member.id, {
  FirstName: 'Ada',
  Surname: 'Admin',
  title: 'Admin, Ada',
});

const PATCHED = memberRecord(ROOT.config.member.id, {
  FirstName: 'Grace',
  Surname: 'Hopper',
  title: 'Hopper, Grace',
});

type BootOptions = {
  memberId?: number;
  memberName?: string;
  answers?: Answers;
};

const boot = async ({ memberId, memberName, answers = {} }: BootOptions = {}) => {
  const shell = installShell(PROFILE_PATH);
  const id = memberId ?? ROOT.config.member.id;
  const url = memberUrl(id);
  const member = { id, name: memberName ?? ROOT.config.member.name };
  shell.answerWith(API_URL, () => json(200, { ...ROOT, config: { ...ROOT.config, member } }));
  const all: Answers = {
    [answerKey('GET', url)]: answer(
      memberRecord(id, { FirstName: 'Ada', Surname: 'Admin', title: 'Admin, Ada' }),
    ),
    [answerKey('GET', `${url}/schema`)]: answer(SELF),
    ...answers,
  };
  const original = shell.fetchMock.getMockImplementation();
  const calls: { method: string; path: string; body: unknown }[] = [];
  shell.fetchMock.mockImplementation((input, init) => {
    const method = init?.method ?? 'GET';
    calls.push({
      method,
      path: pathOf(urlOf(input)),
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    });
    const reply = all[answerKey(method, urlOf(input))];
    return reply ? Promise.resolve(reply()) : original!(input, init);
  });
  await seedFreshFieldFiles(SELF);
  const { bootShell } = await import('../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  return { shell, calls };
};

const openProfile = async (options: BootOptions = {}) => {
  const booted = await boot(options);
  const main = await screen.findByRole('main');
  await within(main).findByRole('textbox', { name: FIRST_NAME });
  return { ...booted, main };
};

const patchAnswers = (record: ApiRecord): Answers => ({
  [answerKey('PATCH', MEMBER_URL)]: answer(record),
});

const retype = async (main: HTMLElement, label: string, text: string) => {
  const box = within(main).getByRole('textbox', { name: label });
  await userEvent.clear(box);
  if (text !== '') {
    await userEvent.type(box, text);
  }
};

const userAreaLink = (name: string) => {
  const main = screen.getByRole('main');
  const navigation = screen.getByRole('navigation');
  const link = screen
    .getAllByRole('link', { name })
    .find((element) => !main.contains(element) && !navigation.contains(element));
  if (!link) {
    throw new Error(`The user area has no link named ${name}`);
  }
  return link;
};

test('the profile route shows the My profile heading and title', async () => {
  const { main } = await openProfile();
  const headings = screen.getAllByRole('heading', { level: 1 });
  expect(headings).toHaveLength(1);
  expect(headings[0].textContent).toBe('My profile');
  expect(main.contains(headings[0])).toBe(true);
  expect(document.title).toBe('My profile');
  expect(screen.queryByText(NOT_FOUND)).toBeNull();
});

test('the profile reads the record and schema of the member in the API root config', async () => {
  const { calls } = await openProfile({ memberId: 7, memberName: 'Jig Editor' });
  const reads = calls.filter((call) => call.method === 'GET').map((call) => call.path);
  expect(reads.filter((path) => path === pathOf(memberUrl(7)))).toHaveLength(1);
  expect(reads.filter((path) => path === pathOf(`${memberUrl(7)}/schema`))).toHaveLength(1);
  expect(calls.some((call) => call.path.includes('/framework/members/1'))).toBe(false);
  expect(reads).not.toContain(pathOf(`${API_URL}/framework/members`));
});

test('the profile shows the change-password field behind a button', async () => {
  const { main } = await openProfile();
  expect(within(main).getByRole('button', { name: 'Change password' })).toBeTruthy();
  expect(within(main).queryByRole('button', { name: 'Set password' })).toBeNull();
  expect(main.querySelector('input[type="password"]')).toBeNull();
});

test('the profile has no Delete, no Back link, no list link and no resource tabs', async () => {
  const { main } = await openProfile();
  await within(main).findByRole('button', { name: 'Save' });
  expect(within(main).queryByRole('button', { name: 'Delete' })).toBeNull();
  expect(within(main).queryByRole('link', { name: 'Back' })).toBeNull();
  expect(within(main).queryByRole('navigation', { name: 'Resources' })).toBeNull();
  const hrefs = within(main)
    .queryAllByRole('link')
    .map((link) => link.getAttribute('href') ?? '');
  expect(hrefs.filter((href) => /\/security\/members\/?$/.test(href))).toEqual([]);
});

test('a save sends only the changed fields and stays on the profile', async () => {
  const { main, calls } = await openProfile({ answers: patchAnswers(PATCHED) });
  await retype(main, FIRST_NAME, 'Grace');
  await retype(main, SURNAME, 'Hopper');
  await userEvent.click(within(main).getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true));
  const patches = calls.filter((call) => call.method === 'PATCH');
  expect(patches).toHaveLength(1);
  expect(patches[0].path).toBe(pathOf(MEMBER_URL));
  expect(patches[0].body).toEqual({ FirstName: 'Grace', Surname: 'Hopper' });
  expect(window.location.pathname).toBe(PROFILE_PATH);
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('My profile');
});

test('a save changes the member name in the user area without reading the API root again', async () => {
  const { main, shell } = await openProfile({
    memberName: 'Ada Admin',
    answers: patchAnswers(PATCHED),
  });
  expect(userAreaLink('Ada Admin')).toBeTruthy();
  await retype(main, FIRST_NAME, 'Grace');
  await retype(main, SURNAME, 'Hopper');
  await userEvent.click(within(main).getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(userAreaLink('Grace Hopper')).toBeTruthy());
  expect(screen.queryByText('Ada Admin')).toBeNull();
  expect(shell.callsTo(API_URL)).toBe(1);
});

test('with an empty surname the header name is the first name alone', async () => {
  const noSurname = memberRecord(ROOT.config.member.id, {
    FirstName: 'Grace',
    Surname: '',
    title: 'Grace',
  });
  const { main } = await openProfile({ memberName: 'Ada Admin', answers: patchAnswers(noSurname) });
  await retype(main, FIRST_NAME, 'Grace');
  await retype(main, SURNAME, '');
  await userEvent.click(within(main).getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(userAreaLink('Grace')).toBeTruthy());
  expect(userAreaLink('Grace').textContent).toBe('Grace');
});

test('the header profile link opens the profile through the router', async () => {
  const shell = installShell(PAGES.url);
  shell.answerWith(API_URL, () =>
    json(200, {
      ...ROOT,
      config: { ...ROOT.config, member: { ...ROOT.config.member, name: 'Ada Admin' } },
    }),
  );
  const original = shell.fetchMock.getMockImplementation();
  const replies: Answers = {
    [answerKey('GET', MEMBER_URL)]: answer(MEMBER),
    [answerKey('GET', `${MEMBER_URL}/schema`)]: answer(SELF),
  };
  shell.fetchMock.mockImplementation((input, init) => {
    const reply = replies[answerKey(init?.method ?? 'GET', urlOf(input))];
    return reply ? Promise.resolve(reply()) : original!(input, init);
  });
  await seedFreshFieldFiles(SELF);
  const { bootShell } = await import('../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  await shell.waitForReady();
  await userEvent.click(userAreaLink('Ada Admin'));
  await waitFor(() => expect(window.location.pathname).toBe(PROFILE_PATH));
  expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('My profile');
  expect(shell.callsTo(API_URL)).toBe(1);
});
