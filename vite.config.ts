import { createModuleBuild } from '../../../vite.module';

export default createModuleBuild({
    root: import.meta.dirname,
    entries: { library: 'client/src/esm/library.ts' },
    cssFileName: 'shell',
});
