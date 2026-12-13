import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
    root: import.meta.dirname,
    build: {
        lib: {
            entry: resolve(import.meta.dirname, 'client/src/i18n.js'),
            formats: ['iife'],
            name: 'ssI18n',
            fileName: () => 'i18n.js',
        },
        outDir: resolve(import.meta.dirname, 'client/dist/js'),
        emptyOutDir: false,
        minify: false,
    },
});
