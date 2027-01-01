import { useEffect, useRef } from 'react';
import type { BatchOperationResult, LightItem } from '../../../contract/types';
import { callApi } from '../../../lib/api/api';
import { _t, inject } from '../../../lib/i18n';
import { isSabotaged } from '../../../lib/sabotage';
import { openConfirm } from '../openConfirm';
import { toast } from '../services';
import type { ListBulkAction } from './ListBulk';

export type BatchAnswer = BatchOperationResult;

export type BatchAction = {
  /** The batch operation */
  name: string;
  label: string;
  canApply: (row: LightItem) => boolean;
  /** `{num}` is filled in a text; a promised text shows as it is */
  prompt: string | ((rows: readonly LightItem[]) => Promise<string>);
  /** The notice, where `{num}` is the number of records changed */
  result: string;
  isDangerous?: boolean;
};

type SendBatchOptions = {
  listUrl: string;
  name: string;
  rows: readonly LightItem[];
  body?: Record<string, unknown>;
  result: string;
};

/** Sends one batch request and tells its result. A request that fails rejects with no notice */
export const sendBatch = async ({
  listUrl,
  name,
  rows,
  body,
  result,
}: SendBatchOptions): Promise<BatchAnswer> => {
  // A batch always has a body, so the empty answer only satisfies the type
  const answer = (await callApi<BatchAnswer>('POST', `${listUrl}:${name}`, {
    body: { ...body, ids: rows.map(({ ID }) => ID) },
  })) ?? { items: [], removed: [], errors: [] };
  const failures = answer.errors.map(({ id, value }) =>
    inject(_t('RelationGrid.BULK_FAILED_ROW', '{label}: {message}'), {
      label: rows.find((row) => row.ID === id)?.meta.title ?? '',
      message: value ?? '',
    }),
  );
  const count = answer.items.length + answer.removed.length;
  toast([inject(result, { num: String(count) }), ...failures].join(' '));
  return answer;
};

const toMessage = (failure: unknown) =>
  failure instanceof Error ? failure.message : String(failure);

type UseBatchActionsOptions = {
  listUrl: string;
  actions: BatchAction[];
  texts: { noneApply: string; leftOut: string };
  onChanged: (name: string, answer: BatchAnswer) => void;
  /** Names the records on show, for a host whose list stays mounted when it shows others */
  listKey?: string;
};

/** The bulk actions of a list, which each send one request for the checked rows they can change */
export const useBatchActions = ({
  listUrl,
  actions,
  texts,
  onChanged,
  listKey = '',
}: UseBatchActionsOptions): ListBulkAction[] => {
  const isAsking = useRef(false);
  const isMounted = useRef(true);
  const shownKey = useRef(listKey);
  useEffect(() => {
    shownKey.current = listKey;
  }, [listKey]);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  /** Resolves to null when there is nothing to ask */
  const readPrompt = async (
    { prompt }: BatchAction,
    rows: readonly LightItem[],
    checkedCount: number,
  ) => {
    if (typeof prompt === 'string') {
      return inject(prompt, { num: String(checkedCount) });
    }
    isAsking.current = true;
    const askedKey = shownKey.current;
    const isStillShown = () => isMounted.current && shownKey.current === askedKey;
    try {
      const text = await prompt(rows);
      return isStillShown() ? text : null;
    } catch (failure) {
      if (isStillShown()) {
        toast(toMessage(failure));
      }
      return null;
    } finally {
      isAsking.current = false;
    }
  };

  /** Resolves to false when nothing was changed, so the list keeps the rows checked */
  const runBatch = async (action: BatchAction, checked: readonly LightItem[]) => {
    const { name, label, result, isDangerous } = action;
    if (isAsking.current) {
      return false;
    }
    // Jig sabotage switch, removed before the pull requests (see Sabotage)
    const rows = isSabotaged('batch-sends-refused')
      ? [...checked]
      : checked.filter(action.canApply);
    if (rows.length === 0) {
      toast(texts.noneApply);
      return false;
    }
    const prompt = await readPrompt(action, rows, checked.length);
    if (prompt === null) {
      return false;
    }
    const leftOut = checked.length - rows.length;
    const message =
      leftOut > 0 ? `${prompt}\n\n${inject(texts.leftOut, { count: String(leftOut) })}` : prompt;
    if (!(await openConfirm({ title: label, message, confirmLabel: label, isDangerous }))) {
      return false;
    }
    try {
      onChanged(name, await sendBatch({ listUrl, name, rows, result }));
    } catch (failure) {
      toast(toMessage(failure));
      return false;
    }
  };

  return actions.map((action) => ({
    name: action.name,
    label: action.label,
    onClick: (rows) => runBatch(action, rows),
  }));
};
