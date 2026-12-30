import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ApiRecord } from '../../../contract/types';
import { recordQueryOptions } from '../recordQueries';

export type InitialRecord = { record: ApiRecord; readAt: number };

/** An older answer can hold old permissions and an old status */
const MAX_AGE = 5000;

/** True when the form that opens took the host's answer as its record, so it must not read it */
export const useInitialRecord = (recordUrl: string, initialRecord?: InitialRecord): boolean => {
  const queryClient = useQueryClient();
  const take = () => {
    const isTaken = initialRecord !== undefined && Date.now() - initialRecord.readAt < MAX_AGE;
    if (isTaken) {
      const { queryKey } = recordQueryOptions(recordUrl);
      queryClient.setQueryData(queryKey, initialRecord.record, { updatedAt: initialRecord.readAt });
    }
    return { recordUrl, isTaken };
  };
  // Only the opening of a form looks at the answer
  const [opened, setOpened] = useState(take);
  if (opened.recordUrl !== recordUrl) {
    setOpened(take());
  }
  return opened.isTaken;
};
