import { createModuleBuild } from '../../../vite.module';

const config = createModuleBuild({
    root: import.meta.dirname,
    entries: {
        react: 'client/src/esm/vendor/react.ts',
        'react-dom': 'client/src/esm/vendor/react-dom.ts',
        'react-dom-client': 'client/src/esm/vendor/react-dom-client.ts',
        'jsx-runtime': 'client/src/esm/vendor/jsx-runtime.ts',
        'prop-types': 'client/src/esm/vendor/prop-types.ts',
        'react-router-dom': 'client/src/esm/vendor/react-router-dom.ts',
    },
    outDir: 'client/dist/esm/vendor',
    external: [],
});

export default {
    ...config,
    build: {
        ...config.build,
        // The library build empties client/dist/esm, so this one builds after it
        emptyOutDir: false,
        rolldownOptions: {
            ...config.build?.rolldownOptions,
            output: { chunkFileNames: 'chunks/[name].js' },
        },
    },
};
