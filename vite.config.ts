import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { createModuleBuild } from '../../../vite.module';

export default defineConfig(({ mode }) => ({
  ...createModuleBuild({
    root: import.meta.dirname,
    entries: {
      library: 'client/src/esm/library.ts',
      'slots/RecordStatus': 'client/src/slots/RecordStatus.tsx',
      'fields/TextField': 'client/src/fields/TextField.tsx',
      'fields/TextareaField': 'client/src/fields/TextareaField.tsx',
      'fields/CheckboxField': 'client/src/fields/CheckboxField.tsx',
      'fields/DropdownField': 'client/src/fields/DropdownField.tsx',
      'fields/NumericField': 'client/src/fields/NumericField.tsx',
      'fields/UnsupportedField': 'client/src/fields/UnsupportedField.tsx',
    },
    cssFileName: 'shell',
    mode,
  }),
  resolve: {
    alias: {
      'use-sync-external-store/shim/with-selector': resolve(
        import.meta.dirname,
        'client/src/esm/vendor/use-sync-external-store-with-selector.ts',
      ),
    },
  },
}));
