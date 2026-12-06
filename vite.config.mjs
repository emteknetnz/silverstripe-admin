import { resolve } from 'path';

const shared = [
  'react',
  'react-dom',
  'react-dom/client',
  'react/jsx-runtime',
  'prop-types',
  'react-router-dom',
  '@silverstripe/admin',
];

export default {
  build: {
    outDir: 'client/dist/esm',
    emptyOutDir: true,
    minify: false,
    lib: {
      entry: {
        admin: resolve(__dirname, 'client/src/esm/admin.js'),
        'shims/react': resolve(__dirname, 'client/src/esm/shims/react.js'),
        'shims/react-dom': resolve(__dirname, 'client/src/esm/shims/react-dom.js'),
        'shims/react-dom-client': resolve(__dirname, 'client/src/esm/shims/react-dom-client.js'),
        'shims/jsx-runtime': resolve(__dirname, 'client/src/esm/shims/jsx-runtime.js'),
        'shims/prop-types': resolve(__dirname, 'client/src/esm/shims/prop-types.js'),
        'shims/react-router-dom': resolve(__dirname, 'client/src/esm/shims/react-router-dom.js'),
        'slots/RecordStatus': resolve(__dirname, 'client/src/esm/slots/RecordStatus.js'),
        'fields/TextField': resolve(__dirname, 'client/src/esm/fields/TextField.js'),
        'fields/TextareaField': resolve(__dirname, 'client/src/esm/fields/TextareaField.js'),
        'fields/CheckboxField': resolve(__dirname, 'client/src/esm/fields/CheckboxField.js'),
        'fields/NumericField': resolve(__dirname, 'client/src/esm/fields/NumericField.js'),
        'fields/DropdownField': resolve(__dirname, 'client/src/esm/fields/DropdownField.js'),
        'fields/DateField': resolve(__dirname, 'client/src/esm/fields/DateField.js'),
      },
      formats: ['es'],
      fileName: (format, entryName) => `${entryName}.js`,
    },
    rollupOptions: { external: shared },
  },
};
