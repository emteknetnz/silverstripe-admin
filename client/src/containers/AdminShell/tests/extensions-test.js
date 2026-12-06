/* global jest, test, expect */

import { loadExtensions, applyExtensions } from '../extensions';

test('applyExtensions passes the result of one extension to the next with the same arguments', () => {
  const first = { updateTitle: (title, record) => `${title} one ${record.ID}` };
  const second = { updateTitle: (title, record) => `${title} two ${record.ID}` };
  expect(applyExtensions([first, second], 'updateTitle', 'Home', { ID: 5 })).toBe('Home one 5 two 5');
});

test('applyExtensions skips an extension without the method', () => {
  const extensions = [
    {},
    { updateRecordActions: () => [] },
    { updateTitle: (title) => `${title}!` },
  ];
  expect(applyExtensions(extensions, 'updateTitle', 'Home', {})).toBe('Home!');
  expect(applyExtensions([], 'updateTitle', 'Home', {})).toBe('Home');
});

test('applyExtensions skips a method that throws, logs it and passes the value on', () => {
  const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
  const extensions = [
    { updateTitle: (title) => `${title}1` },
    { updateTitle: () => { throw new Error('Boom'); } },
    { updateTitle: (title) => `${title}3` },
  ];
  let result;
  try {
    result = applyExtensions(extensions, 'updateTitle', 'Home', {});
    expect(spy).toHaveBeenCalledTimes(1);
  } finally {
    spy.mockRestore();
  }
  expect(result).toBe('Home13');
});

test('applyExtensions lets an extension remove a named core action and add its own', () => {
  const actions = [
    { name: 'publish', label: 'Publish', onClick: () => {} },
    { name: 'unpublish', label: 'Unpublish', onClick: () => {} },
  ];
  const extension = {
    updateRecordActions: (items) => [
      ...items.filter((item) => item.name !== 'unpublish'),
      { name: 'copy-link', label: 'Copy link', onClick: () => {} },
    ],
  };
  const result = applyExtensions([extension], 'updateRecordActions', actions, { ID: 1 });
  expect(result.map((item) => item.name)).toEqual(['publish', 'copy-link']);
  expect(result[1].label).toBe('Copy link');
});

test('loadExtensions resolves the default exports in URL order', async () => {
  const importer = jest.fn((url) => Promise.resolve({ default: { id: url } }));
  const result = await loadExtensions(['/ext-a.js', '/ext-b.js'], importer);
  expect(result).toEqual([{ id: '/ext-a.js' }, { id: '/ext-b.js' }]);
  expect(importer).toHaveBeenCalledTimes(2);
  expect(importer.mock.calls[0][0]).toBe('/ext-a.js');
  expect(importer.mock.calls[1][0]).toBe('/ext-b.js');
  expect(await loadExtensions([], importer)).toEqual([]);
});
