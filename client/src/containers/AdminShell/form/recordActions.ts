import type { ApiRecord } from '../../../contract/types';
import type { Extension } from '../../../lib/modules/extensions';

/** What a record form gives the actions that a host adds to it, see `specs/form-context.md` */
export type RecordActionTools = {
  /** Submits the form. True when nothing is left to save, false when the save was refused */
  save: () => Promise<boolean>;
  /** Reads the record again for its meta and token, and changes no value of the form */
  refreshRecord: () => Promise<void>;
  /** Reads the record and the schema again, so the form resets to what is stored */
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
