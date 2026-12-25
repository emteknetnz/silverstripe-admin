import { useState, type FormEvent } from 'react';
import type { LightItem, PagedList, Relation } from '../../../contract/types';
import { callApi, getApiUrl } from '../../../lib/api/api';
import { _t } from '../../../lib/i18n';
import { toErrorMessages, toRowLabel } from './listText';

export type RelationLinkProps = {
  relation: Relation;
  /** The IDs of the rows the grid shows, which the match list leaves out */
  linkedIds: number[];
  /** Called after a link succeeded, with the label of the linked row */
  onLinked: (label: string) => void;
};

const toError = (failure: unknown) =>
  failure instanceof Error ? failure : new Error(String(failure));

/** "Link existing": searches the child resource and links a match with `PUT <list>/<ID>` */
export const RelationLink = ({ relation, linkedIds, onLinked }: RelationLinkProps) => {
  const { list, resource, columns } = relation;
  const [text, setText] = useState('');
  const [matches, setMatches] = useState<LightItem[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const shown = matches.filter((match) => !linkedIds.includes(match.ID));

  const find = async (event: FormEvent) => {
    event.preventDefault();
    if (text === '') {
      return;
    }
    setErrors([]);
    try {
      const params = new URLSearchParams({ q: text });
      const body = await callApi<PagedList>(
        'GET',
        `${getApiUrl()}/${resource}?${params.toString()}`,
      );
      setMatches(body?.items ?? []);
    } catch (failure) {
      setErrors(toErrorMessages(toError(failure)));
    }
  };

  const link = async (item: LightItem) => {
    setErrors([]);
    try {
      await callApi('PUT', `${list}/${item.ID}`);
      setMatches((previous) => previous.filter((match) => match.ID !== item.ID));
      onLinked(toRowLabel(item, columns));
    } catch (failure) {
      setErrors(toErrorMessages(toError(failure)));
    }
  };

  return (
    <div className="relation-grid__link">
      <form className="list-screen__search" onSubmit={(event) => void find(event)}>
        <input
          type="search"
          aria-label={_t('RelationGrid.LINK_EXISTING', 'Link existing')}
          placeholder={_t('RelationGrid.LINK_EXISTING', 'Link existing')}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit" className="btn btn-secondary">
          {_t('RelationGrid.FIND', 'Find')}
        </button>
      </form>
      {errors.length > 0 && (
        <div role="alert">
          {errors.map((message, index) => (
            <p key={index}>{message}</p>
          ))}
        </div>
      )}
      {shown.length > 0 && (
        <ul className="relation-grid__matches">
          {shown.map((item) => (
            <li key={item.ID}>
              {toRowLabel(item, columns)}{' '}
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={() => void link(item)}
              >
                {_t('RelationGrid.LINK', 'Link')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
