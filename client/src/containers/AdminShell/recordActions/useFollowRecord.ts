import { useEffect, useLayoutEffect, useRef } from 'react';
import type { ApiRecord } from '../../../contract/types';
import type { RecordActionTools } from '../form/recordActions';

type FollowRecordOptions = {
  /** The record of the open form */
  record: ApiRecord;
  tools: RecordActionTools;
  isBusy: boolean;
  /** The answer of a read that the host shares with the rest of the screen */
  latest: ApiRecord | null | undefined;
  latestAt: number;
  /** The time of the answer that was there when the form opened */
  openedAt: number;
  /** The facts that a change from beside the form can alter and that the form shows */
  readFacts: (record: ApiRecord) => string;
};

/** Reads the open form again when a new answer of the shared read differs from its record */
export const useFollowRecord = ({
  record,
  tools,
  isBusy,
  latest,
  latestAt,
  openedAt,
  readFacts,
}: FollowRecordOptions) => {
  const seenAt = useRef(openedAt);
  const latestRecord = useRef(record);
  useLayoutEffect(() => {
    latestRecord.current = record;
  });

  useEffect(() => {
    // A save or an action reads the form itself, so the answer waits until it has ended
    if (isBusy || latest === undefined || latest === null || seenAt.current === latestAt) {
      return undefined;
    }
    // TanStack Query renders the record that an action has just read one timer after its write
    const timer = setTimeout(() => {
      seenAt.current = latestAt;
      if (readFacts(latest) !== readFacts(latestRecord.current)) {
        void tools.run('follow-record', tools.refreshRecord);
      }
    });
    return () => clearTimeout(timer);
  });
};
