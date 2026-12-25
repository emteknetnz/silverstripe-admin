import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { _t, inject } from '../../../lib/i18n';
import { ListToolbarItems, type ListToolbarItem } from './ListBulk';
import type { ListContext } from './ListContext';
import recordEditorSupport from './record-editor-support.json';

/** The components of a support map that are placeholders */
export const toPlaceholders = (support: Record<string, string>): string[] =>
  Object.entries(support)
    .filter(([, value]) => value === 'placeholder')
    .map(([className]) => className);

const placeholders = toPlaceholders(recordEditorSupport);

/** One unsupported marker per placeholder component */
export const UnsupportedMarkers = ({ names }: { names: string[] }) => (
  <>
    {names.map((className) => (
      <div key={className} className="unsupported-field">
        {inject(_t('ListGrid.UNSUPPORTED_COMPONENT', '{className} is not supported yet'), {
          className,
        })}
      </div>
    ))}
  </>
);

export type ListSearchProps = {
  /** The search text in the list state */
  q: string;
  onSearch: (text: string) => void;
  /** Shows the label text in the empty box too, for a toolbar with a second box */
  hasPlaceholder?: boolean;
};

export const ListSearch = ({ q, onSearch, hasPlaceholder = false }: ListSearchProps) => {
  const [text, setText] = useState(q);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    onSearch(text);
  };

  return (
    <form className="list-screen__search" onSubmit={submitSearch}>
      <input
        type="search"
        aria-label={_t('Admin.SEARCH', 'Search')}
        placeholder={hasPlaceholder ? _t('Admin.SEARCH', 'Search') : undefined}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <button type="submit" className="btn btn-secondary">
        {_t('Admin.SEARCH', 'Search')}
      </button>
    </form>
  );
};

export type ListToolbarProps = ListSearchProps & {
  canCreate: boolean;
  addPath: string;
  /** The items of `updateListToolbar`, after the search form and Add */
  items: ListToolbarItem[];
  context: ListContext;
};

export const ListToolbar = ({
  q,
  canCreate,
  addPath,
  items,
  context,
  onSearch,
}: ListToolbarProps) => (
  <div className="list-screen__toolbar">
    <ListSearch q={q} onSearch={onSearch} />
    {canCreate && (
      <Link className="list-screen__add btn btn-primary" to={addPath}>
        {_t('Admin.LIST_ADD', 'Add')}
      </Link>
    )}
    <ListToolbarItems items={items} context={context} />
    <UnsupportedMarkers names={placeholders} />
  </div>
);
