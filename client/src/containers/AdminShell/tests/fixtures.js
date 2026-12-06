export const schema = {
  id: 'ApiForm_pages_1',
  name: 'ApiForm_pages_1',
  fields: [
    {
      name: 'Title',
      id: 'Form_Title',
      type: 'Text',
      schemaType: 'String',
      component: 'TextField',
      title: 'Title',
      extraClass: 'text',
      attributes: {},
      data: {},
    },
    {
      name: 'Content',
      id: 'Form_Content',
      type: 'Text',
      schemaType: 'String',
      component: 'TextField',
      title: 'Content',
      extraClass: 'htmleditor',
      attributes: {},
      data: { rows: 20 },
    },
  ],
  actions: [],
};

export const state = {
  id: 'ApiForm_pages_1',
  fields: [
    { id: 'Form_Title', name: 'Title', value: 'Hello', message: null, data: {} },
    { id: 'Form_Content', name: 'Content', value: '<p>Body</p>', message: null, data: { rows: 20 } },
  ],
  messages: [],
};

export const defaultValues = { Title: 'Hello', Content: '<p>Body</p>' };
