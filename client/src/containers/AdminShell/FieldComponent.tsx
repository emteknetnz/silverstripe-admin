import { Suspense } from 'react';
import type { FormField } from '../../contract/types';
import NotFoundComponent from '../../components/NotFoundComponent/NotFoundComponent';
import Loading from '../../components/Loading/Loading';
import { LoadedFile } from '../../lib/modules/LoadedFile';
import type { Importer } from '../../lib/modules/moduleLoader';
import { ComponentBoundary } from './ComponentBoundary';

export type FieldComponentProps = {
    field: FormField;
    importer?: Importer;
    [prop: string]: unknown;
};

export const FieldComponent = ({
    field,
    importer,
    ...rest
}: FieldComponentProps) => {
    const placeholder = (
        <NotFoundComponent
            title={typeof field.title === 'string' ? field.title : undefined}
            className={field.component ?? ''}
        />
    );
    if (!field.componentFile) {
        return placeholder;
    }
    return (
        <ComponentBoundary
            url={field.componentFile}
            phpClass={field.component ?? undefined}
            fallback={placeholder}
        >
            <Suspense fallback={<Loading />}>
                <LoadedFile
                    url={field.componentFile}
                    importer={importer}
                    fileProps={{ ...field, ...rest }}
                />
            </Suspense>
        </ComponentBoundary>
    );
};

export default FieldComponent;
