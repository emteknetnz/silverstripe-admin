import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { _t } from '../../../lib/i18n';
import { ListToolbarItems, type ListToolbarItem } from './ListBulk';
import type { ListContext } from './ListContext';
import recordEditorSupport from './record-editor-support.json';

/** The components of a support map that are placeholders */
export const toPlaceholders = (support: Record<string, string>): string[] =>
  Object.entries(support)
    .filter(([, value]) => value === 'placeholder')
    .map(([className]) => className);

const placeholders = toPlaceholders(recordEditorSupport);

const markerLabels: Record<string, () => string> = {
  GridFieldArchiveAction: () =>
    _t('ListGrid.ARCHIVE_NOT_SUPPORTED', 'Archive is not supported yet'),
  GridFieldImportButton: () => _t('ListGrid.IMPORT_NOT_SUPPORTED', 'Import is not supported yet'),
};

/** The resources that have no import, because they are never imported from a file */
const NO_IMPORT_RESOURCES = ['framework/members', 'framework/groups'];

export type MarkerList = {
  /** The resource address, `<module>/<resource>` */
  resource: string;
  isVersioned: boolean;
};

/** Keeps the markers that apply to the list: archive on a versioned list, import everywhere but members and groups */
export const selectMarkers = (names: string[], { resource, isVersioned }: MarkerList): string[] =>
  names.filter((className) => {
    if (className === 'GridFieldArchiveAction') {
      return isVersioned;
    }
    if (className === 'GridFieldImportButton') {
      return !NO_IMPORT_RESOURCES.includes(resource);
    }
    return true;
  });

/** One unsupported marker per placeholder component */
export const UnsupportedMarkers = ({ names }: { names: string[] }) => (
  <>
    {names.map((className) => (
      <div key={className} className="unsupported-field">
        {markerLabels[className]?.() ?? className}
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
  // Not a `key` on the form, which would drop the focus of a search from this box
  const [shownQ, setShownQ] = useState(q);
  if (shownQ !== q) {
    setShownQ(q);
    setText(q);
  }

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

export type ListToolbarProps = ListSearchProps &
  MarkerList & {
    canCreate: boolean;
    /** `null` shows no add link */
    addPath: string | null;
    /** The items of `updateListToolbar`, after the search form and Add */
    items: ListToolbarItem[];
    context: ListContext;
    hasUnsupportedMarkers: boolean;
  };

export const ListToolbar = ({
  q,
  canCreate,
  addPath,
  items,
  context,
  resource,
  isVersioned,
  onSearch,
  hasUnsupportedMarkers,
}: ListToolbarProps) => (
  <div className="list-screen__toolbar">
    <ListSearch q={q} onSearch={onSearch} />
    {canCreate && addPath !== null && (
      <Link className="list-screen__add btn btn-primary" to={addPath}>
        {_t('Admin.LIST_ADD', 'Add')}
      </Link>
    )}
    <ListToolbarItems items={items} context={context} />
    {hasUnsupportedMarkers && (
      <UnsupportedMarkers names={selectMarkers(placeholders, { resource, isVersioned })} />
    )}
  </div>
);
