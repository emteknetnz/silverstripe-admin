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
  // A kept token stays until a `PATCH`, a Reload or an Overwrite brings another one
  let isKept = false;
  let editedNames: readonly string[] = [];
  // Takes a read's token and values, unless a stored value changed under an unsaved edit
  const takeRead = (etag: string | null, next: FormValues, unsaved: readonly string[]) => {
    isKept = unsaved.some(
      (name) =>
        name in tokenValues && name in next && !isSameContent(tokenValues[name], next[name]),
    );
    if (!isKept) {
      token.current = etag;
      tokenValues = next;
    }
  };
  const pickValues = (record: ApiRecord | null, names: readonly string[]): FormValues =>
    Object.fromEntries(
      names
        .filter((name) => record !== null && name in record)
        .map((name) => [name, toFormValue(record?.[name])]),
    );
  const token = {
    current: etag,
    setEditedNames: (names: readonly string[]) => {
      editedNames = names;
    },
    /** Takes the token of a schema answer */
    takeSchema: (answer: FormSchemaAnswer) => {
      if (isKept) {
        return;
      }
      // An edit that this schema can no longer send is dropped by the form
      const sendable = findSendableNames(answer);
      // Jig sabotage switch, removed before the pull requests (see Sabotage)
      const isCompared = !isSabotaged('token-hides-change');
      takeRead(
        answer.etag ?? null,
        buildDefaultValues(answer),
        isCompared ? editedNames.filter((name) => sendable.has(name)) : [],
      );
    },
    /**
     * Takes the token of the record that a save reads after an operation.
     * `written` names the keys this save wrote, `typed` the keys the user changed since it began.
     */
    takeReread: (
      record: ApiRecord,
      names: readonly string[],
      written: readonly string[],
      typed: readonly string[],
    ) => {
      if (isKept) {
        return;
      }
      // Jig sabotage switch, removed before the pull requests (see Sabotage)
      const isCompared = !isSabotaged('operation-hides-change');
      // A written key still counts as edited until the save ends, so only `typed` says it changed
      const unsaved = [
        ...editedNames.filter((name) => !written.includes(name)),
        ...typed.filter((name) => written.includes(name)),
      ];
      takeRead(record.meta.etag ?? null, pickValues(record, names), isCompared ? unsaved : []);
    },
    /** Takes the token of a write that the API accepted, or of the record that Overwrite read */
    takeRecord: (record: ApiRecord | null, names: readonly string[]) => {
      isKept = false;
      token.current = record?.meta.etag ?? null;
      tokenValues = pickValues(record, names);
    },
    /** Lets the next schema answer bring its token, whatever it holds */
    forget: () => {
      isKept = false;
      tokenValues = {};
    },
  };
  return token;
};
