import type { ApiRecord, FormSchemaAnswer } from '../../../contract/types';
import type { FormValues } from '../../../lib/form/context';
import { isSameContent } from '../../../lib/form/content';
import { isSabotaged } from '../../../lib/sabotage';
import { buildDefaultValues, findSendableNames, toFormValue } from './recordValues';

/**
 * The concurrency token of a record form and the stored values that it stands for,
 * as `specs/form-context.md` -> "Edit conflicts" says
 */
export const createRecordToken = (etag: string | null, values: FormValues) => {
  let tokenValues = values;
  // A kept token stays until a write, a Reload or an Overwrite brings another one
  let isKept = false;
  let editedNames: readonly string[] = [];
  const token = {
    current: etag,
    setEditedNames: (names: readonly string[]) => {
      editedNames = names;
    },
    /** Takes the token of a schema answer, unless a stored value changed under an edit */
    takeSchema: (answer: FormSchemaAnswer) => {
      if (isKept) {
        return;
      }
      const next = buildDefaultValues(answer);
      // An edit that this schema can no longer send is dropped by the form
      const sendable = findSendableNames(answer);
      // Jig sabotage switch, removed before the pull requests (see Sabotage)
      const isCompared = !isSabotaged('token-hides-change');
      isKept =
        isCompared &&
        editedNames.some(
          (name) =>
            sendable.has(name) &&
            name in tokenValues &&
            name in next &&
            !isSameContent(tokenValues[name], next[name]),
        );
      if (!isKept) {
        token.current = answer.etag ?? null;
        tokenValues = next;
      }
    },
    /** Takes the token of a write that the API accepted, or of the record that Overwrite read */
    takeRecord: (record: ApiRecord | null, names: readonly string[]) => {
      isKept = false;
      token.current = record?.meta.etag ?? null;
      tokenValues = Object.fromEntries(
        names
          .filter((name) => record !== null && name in record)
          .map((name) => [name, toFormValue(record?.[name])]),
      );
    },
    /** Lets the next schema answer bring its token, whatever it holds */
    forget: () => {
      isKept = false;
      tokenValues = {};
    },
  };
  return token;
};
