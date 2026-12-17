import { defineConfig } from 'vite';
import { createModuleBuild } from '../../../vite.module';

export default defineConfig(({ mode }) =>
    createModuleBuild({
        root: import.meta.dirname,
        entries: {
            library: 'client/src/esm/library.ts',
            'slots/RecordStatus': 'client/src/slots/RecordStatus.tsx',
            'fields/UnsupportedField': 'client/src/fields/UnsupportedField.tsx',
        },
        cssFileName: 'shell',
        mode,
    }),
);
