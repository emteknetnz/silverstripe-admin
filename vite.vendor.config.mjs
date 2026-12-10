import { resolve } from 'path';

const react19 = resolve(__dirname, 'node_modules/react-19');
const reactDom19 = resolve(__dirname, 'node_modules/react-dom-19');

export default {
  resolve: {
    alias: [
      { find: /^react$/, replacement: react19 },
      { find: /^react\/(.*)$/, replacement: `${react19}/$1` },
      { find: /^react-dom$/, replacement: reactDom19 },
      { find: /^react-dom\/(.*)$/, replacement: `${reactDom19}/$1` },
    ],
  },
  define: { 'process.env.NODE_ENV': JSON.stringify('development') },
  build: {
    outDir: 'client/dist/esm/vendor',
    emptyOutDir: true,
    minify: false,
    lib: {
      entry: {
        react: resolve(__dirname, 'client/src/esm/vendor/react.js'),
        'react-dom': resolve(__dirname, 'client/src/esm/vendor/react-dom.js'),
        'react-dom-client': resolve(__dirname, 'client/src/esm/vendor/react-dom-client.js'),
        'jsx-runtime': resolve(__dirname, 'client/src/esm/vendor/jsx-runtime.js'),
        'prop-types': resolve(__dirname, 'client/src/esm/vendor/prop-types.js'),
        'react-router-dom': resolve(__dirname, 'client/src/esm/vendor/react-router-dom.js'),
      },
      formats: ['es'],
      fileName: (format, entryName) => `${entryName}.js`,
    },
    rollupOptions: {
      output: { chunkFileNames: 'chunks/[name].js' },
    },
  },
};
