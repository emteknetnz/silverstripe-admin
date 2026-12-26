import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import type { FormField } from '../../../contract/types';
import { useField } from '../../../lib/form/hooks';
import { _t } from '../../../lib/i18n';
import { collectLeaves, isStructural } from './recordValues';
import { Fields, toText, type RenderProps } from './SchemaForm';

const TAB_PARAMETER = 'tab';

const holdsTab = (tab: FormField, id: string): boolean =>
  tab.id === id || (tab.children ?? []).some((child) => holdsTab(child, id));

const readInitialIndex = (tabs: FormField[]): number => {
  const id = new URLSearchParams(window.location.search).get(TAB_PARAMETER);
  const index = id === null ? -1 : tabs.findIndex((tab) => holdsTab(tab, id));
  return Math.max(index, 0);
};

// The URL gets the tab with no new history entry and the router's own history state kept
const writeTabToUrl = (id: string) => {
  const url = new URL(window.location.href);
  url.searchParams.set(TAB_PARAMETER, id);
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
};

type SetErrored = Dispatch<SetStateAction<string[]>>;

// The form library keeps a field's error with the field, so each field of a tab is asked for its own.
// The setter is a state setter, which never changes, so the effects run only when the error appears or goes.
const ErrorSensor = ({ name, setErrored }: { name: string; setErrored: SetErrored }) => {
  const { error } = useField(name);
  const hasError = Boolean(error);
  useEffect(() => {
    if (!hasError) {
      return undefined;
    }
    setErrored((current) => (current.includes(name) ? current : [...current, name]));
    return () => setErrored((current) => current.filter((item) => item !== name));
  }, [name, hasError, setErrored]);
  return null;
};

export const TabSet = ({ field, ...rest }: RenderProps & { field: FormField }) => {
  const tabs = field.children ?? [];
  const [active, setActive] = useState(() => readInitialIndex(tabs));
  const [errored, setErrored] = useState<string[]>([]);
  const [seenErrors, setSeenErrors] = useState<string[]>([]);
  const hideNav = rest.states.find((state) => state.id === field.id)?.hideNav === true;
  // The form's ID prefixes the tab IDs, as it does the field IDs, so two forms on a page share none
  const prefix = `${rest.formId}_`;
  const namesByTab = tabs.map((tab) =>
    collectLeaves(tab.children ?? [])
      .filter((leaf) => !isStructural(leaf))
      .map((leaf) => leaf.name),
  );
  // After a failed save, the first tab that holds a new error opens, so the first problem is visible
  if (errored !== seenErrors) {
    setSeenErrors(errored);
    if (errored.some((name) => !seenErrors.includes(name))) {
      const first = namesByTab.findIndex((names) => names.some((name) => errored.includes(name)));
      if (first >= 0) {
        setActive(first);
      }
    }
  }

  const select = (index: number, id: string) => {
    setActive(index);
    writeTabToUrl(id);
  };

  return (
    <div className="schema-form__tabs">
      {namesByTab.flat().map((name) => (
        <ErrorSensor key={name} name={name} setErrored={setErrored} />
      ))}
      {hideNav ? null : (
        <div role="tablist" className="nav nav-tabs">
          {tabs.map((tab, index) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`${prefix}${tab.id}-tab`}
              aria-selected={index === active}
              aria-controls={`${prefix}${tab.id}-panel`}
              className={`nav-link${index === active ? ' active' : ''}`}
              onClick={() => select(index, tab.id)}
            >
              {toText(tab.title) ?? tab.name}
              {namesByTab[index]?.some((name) => errored.includes(name)) ? (
                <span className="schema-form__tab-error">
                  <span aria-hidden="true" className="schema-form__tab-error-icon" />
                  <span className="visually-hidden">
                    {_t('Admin.TAB_HAS_ERRORS', 'This tab has errors')}
                  </span>
                </span>
              ) : null}
            </button>
          ))}
        </div>
      )}
      {tabs.map((tab, index) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${prefix}${tab.id}-panel`}
          aria-labelledby={`${prefix}${tab.id}-tab`}
          hidden={index !== active}
        >
          <Fields fields={tab.children ?? []} {...rest} />
        </div>
      ))}
    </div>
  );
};
