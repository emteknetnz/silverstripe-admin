import { Suspense } from 'react';
import { getRecordMeta } from '../../lib/modules/recordMeta';
import { LoadedFile } from '../../lib/modules/LoadedFile';
import type { Importer } from '../../lib/modules/moduleLoader';
import { ComponentBoundary } from './ComponentBoundary';

export type SlotProps = {
    urls: string[];
    slotProps: Record<string, unknown>;
    importer?: Importer;
};

export const Slot = ({ urls, slotProps, importer }: SlotProps) => {
    const { className } = getRecordMeta(slotProps.record);
    return (
        <>
            {urls.map((url) => (
                <ComponentBoundary
                    key={url}
                    url={url}
                    phpClass={className}
                    fallback={null}
                >
                    <Suspense fallback={null}>
                        <LoadedFile
                            url={url}
                            importer={importer}
                            fileProps={slotProps}
                        />
                    </Suspense>
                </ComponentBoundary>
            ))}
        </>
    );
};

export default Slot;
