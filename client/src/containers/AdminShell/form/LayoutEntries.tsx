import { Suspense } from 'react';
import type { FormField, FormSchemaAnswer } from '../../../contract/types';
import { LoadedFile } from '../../../lib/modules/LoadedFile';
import type { Importer } from '../../../lib/modules/moduleLoader';
import { ComponentBoundary } from '../ComponentBoundary';
import { FieldComponent } from '../FieldComponent';

export type LayoutEntriesProps = { schema: FormSchemaAnswer; importer?: Importer };

const collectEntries = (fields: FormField[]): FormField[] =>
  fields.flatMap((field) => [
    ...(field.data.layout ? [field] : []),
    ...collectEntries(field.children ?? []),
  ]);

export const LayoutEntries = ({ schema, importer }: LayoutEntriesProps) => (
  <>
    {collectEntries(schema.schema.fields).map((entry) =>
      entry.componentFile ? (
        // A failed entry renders nothing, never the field placeholder (specs/component-registry.md)
        <ComponentBoundary
          key={entry.id}
          url={entry.componentFile}
          phpClass={entry.fieldClass}
          fallback={null}
        >
          <Suspense fallback={null}>
            <LoadedFile
              url={entry.componentFile}
              importer={importer}
              fileProps={{
                layout: entry.data.layout,
                field: entry,
                slots: entry.data.slots ?? {},
              }}
            />
          </Suspense>
        </ComponentBoundary>
      ) : (
        // An entry no epic has built yet shows the placeholder, so it is visible, never absent
        <FieldComponent key={entry.id} field={entry} />
      ),
    )}
  </>
);

export default LayoutEntries;
