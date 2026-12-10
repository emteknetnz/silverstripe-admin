import { resolve } from 'path';

export default {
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
