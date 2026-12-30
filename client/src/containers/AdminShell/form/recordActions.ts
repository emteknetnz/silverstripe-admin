import type { ApiRecord } from '../../../contract/types';
import type { Extension } from '../../../lib/modules/extensions';

/** What a record form gives the actions that a host adds to it, see `specs/form-context.md` */
export type RecordActionTools = {
  /** Submits the form. True when the save was accepted or the form is clean, false when it was refused */
  save: () => Promise<boolean>;
  /** Reads the record and the schema again, and keeps what the user typed */
  refreshRecord: () => Promise<void>;
  /** Reads the record and the schema again, and then drops every edit */
  reload: () => Promise<void>;
  /** Marks the form clean, so the host can leave without the unsaved-changes dialog */
  discardChanges: () => void;
  /** Runs work under a name: busy until it settles, a second run is ignored, an ApiError shows as the form's error */
  run: (name: string, work: () => Promise<void>) => Promise<void>;
  isBusy: (name: string) => boolean;
};

export type RecordActionsProps = {
  record: ApiRecord;
  extensions: readonly Extension[];
  tools: RecordActionTools;
};
