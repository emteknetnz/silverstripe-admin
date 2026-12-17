import { Suspense } from 'react';
import { useParams } from 'react-router-dom';
import type { MenuEntry } from '../../contract/types';
import Loading from '../../components/Loading/Loading';
import { _t } from '../../lib/i18n';
import { LoadedFile } from '../../lib/modules/LoadedFile';
import type { Importer } from '../../lib/modules/moduleLoader';
import { ComponentBoundary } from './ComponentBoundary';

export type SectionComponentProps = {
    entry: MenuEntry;
    componentFile: string;
    importer?: Importer;
};

const SectionFile = ({
    entry,
    componentFile,
    importer,
}: SectionComponentProps) => {
    const [view = null, id = null] = (useParams()['*'] ?? '')
        .split('/')
        .filter((segment) => segment !== '');
    return (
        <LoadedFile
            url={componentFile}
            importer={importer}
            fileProps={{
                section: entry,
                resources: entry.resources ?? [],
                sectionPath: entry.url,
                view,
                id,
            }}
        />
    );
};

export const SectionComponent = (props: SectionComponentProps) => (
    <ComponentBoundary
        url={props.componentFile}
        fallback={
            <p>
                {_t(
                    'Admin.SHELL_SECTION_NOT_YET',
                    'This section is not available yet.',
                )}
            </p>
        }
    >
        <Suspense fallback={<Loading />}>
            <SectionFile {...props} />
        </Suspense>
    </ComponentBoundary>
);

export default SectionComponent;
