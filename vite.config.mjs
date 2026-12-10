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

const src = (dir) => resolve(__dirname, 'client/src', dir);

export default {
  define: { 'process.env.NODE_ENV': JSON.stringify('development') },
  esbuild: { loader: 'jsx', include: /client\/src\/.*\.jsx?$/, exclude: [] },
  resolve: {
    alias: {
      lib: src('lib'),
      components: src('components'),
      containers: src('containers'),
      state: src('state'),
      boot: src('boot'),
      hooks: src('hooks'),
      legacy: src('legacy'),
      i18n: src('i18n'),
      modernizr: resolve(__dirname, 'node_modules/@silverstripe/webpack-config/js/resolve.js'),
    },
  },
  build: {
    outDir: 'client/dist/esm',
    emptyOutDir: true,
    minify: false,
    lib: {
      entry: {
        admin: resolve(__dirname, 'client/src/esm/admin.js'),
        library: resolve(__dirname, 'client/src/esm/library.js'),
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
      cssFileName: 'shell',
      fileName: (format, entryName) => `${entryName}.js`,
    },
    rollupOptions: { external: shared },
  },
};
