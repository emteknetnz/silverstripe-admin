import { useContext, type ReactNode } from 'react';
import type { FormField, ShowWhen as Rule } from '../../../contract/types';
import { FieldSchemaContext } from '../../../lib/form/context';
import { useFieldValue } from '../../../lib/form/hooks';

type ShowWhenProps = { data: FormField['data']; error: string | null; children: ReactNode };

// Hidden and not removed, because a picker keeps the titles of its new choices in its own state
const Conditional = ({ rule, error, children }: Omit<ShowWhenProps, 'data'> & { rule: Rule }) => {
  const value = useFieldValue(rule.field);
  const controller = useContext(FieldSchemaContext)[rule.field];
  const isShown =
    !controller ||
    controller.schemaType === 'Structural' ||
    error !== null ||
    rule.values.includes(String(value));
  return <div hidden={!isShown}>{children}</div>;
};

/** Shows a field only while another field of the form has one of the values that `data.showWhen` names */
export const ShowWhen = ({ data, error, children }: ShowWhenProps) =>
  data.showWhen ? (
    <Conditional rule={data.showWhen} error={error}>
      {children}
    </Conditional>
  ) : (
    children
  );
