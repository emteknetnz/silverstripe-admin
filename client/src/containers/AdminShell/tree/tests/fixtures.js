/* global jest, global */

const makeItem = (ID, Title, ParentID, hasChildren) => ({
  ID,
  Title,
  MenuTitle: Title,
  ParentID,
  Sort: ID,
  meta: { className: 'Page', status: 'published', hasChildren },
  links: { self: `/admin/api/cms/pages/${ID}` },
});

const makeChildren = (prefix, idBase, parentId) => Array.from({ length: 250 }, (unused, index) => (
  makeItem(idBase + index + 1, `${prefix} ${index + 1}`, parentId, false)
));

const branches = {
  '/admin/api/cms/pages': {
    items: [
      makeItem(1, 'Alpha', 0, true),
      makeItem(2, 'Beta', 0, false),
      makeItem(3, 'Gamma', 0, true),
    ],
  },
  '/admin/api/cms/pages/1/children': {
    items: [makeItem(11, 'Alpha one', 1, false), makeItem(12, 'Alpha two', 1, true)],
    meta: { ancestors: [{ ID: 1, Title: 'Alpha' }] },
  },
  '/admin/api/cms/pages/3/children': {
    items: makeChildren('Gamma child', 1000, 3),
  },
  '/admin/api/cms/pages/12/children': {
    items: makeChildren('Deep child', 2000, 12),
    meta: { ancestors: [{ ID: 1, Title: 'Alpha' }, { ID: 12, Title: 'Alpha two' }] },
  },
};

const notFound = { status: 'error', errors: [{ type: 'error', code: 'not_found', value: 'Not found' }] };

const respond = (status, body) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

export const parseUrl = (url) => new URL(decodeURIComponent(url), 'http://localhost');

export const mockFetch = () => {
  global.fetch = jest.fn((url) => {
    const { pathname, searchParams } = parseUrl(url);
    const branch = branches[pathname];
    if (!branch) {
      return respond(404, notFound);
    }
    const limit = Number(searchParams.get('limit') || 100);
    const total = branch.items.length;
    let offset = Number(searchParams.get('offset') || 0);
    if (searchParams.get('at')) {
      const index = branch.items.findIndex((item) => String(item.ID) === searchParams.get('at'));
      if (index >= 0) {
        offset = Math.floor(index / limit) * limit;
      }
    }
    const body = {
      items: branch.items.slice(offset, offset + limit),
      total,
      limit,
      offset,
      can: { view: true, create: true },
    };
    if (branch.meta) {
      body.meta = branch.meta;
    }
    return respond(200, body);
  });
};

export const fetchedUrls = () => global.fetch.mock.calls.map(([url]) => parseUrl(url));

export const hasUrlFor = (pathname, offset) => fetchedUrls().some(({ pathname: path, searchParams }) => (
  path === pathname
  && searchParams.get('limit') === '100'
  && Number(searchParams.get('offset') || 0) === offset
  && searchParams.get('at') === null
));
