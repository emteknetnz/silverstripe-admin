import { Link } from 'react-router-dom';
import type { MenuResource } from '../../contract/types';
import { _t } from '../../lib/i18n';

export type ResourceTabsProps = {
  /** The router path of the section, without slashes */
  section: string;
  /** Every resource of the menu entry */
  resources: MenuResource[];
  /** The name of the resource on screen */
  current: string;
};

export const ResourceTabs = ({ section, resources, current }: ResourceTabsProps) => {
  if (resources.length < 2) {
    return null;
  }
  return (
    <nav className="resource-tabs" aria-label={_t('Admin.RESOURCE_TABS', 'Resources')}>
      <ul className="resource-tabs__list">
        {resources.map((resource) => (
          <li key={resource.name}>
            <Link
              className="resource-tabs__link"
              to={`/${section}/${resource.name}`}
              aria-current={resource.name === current ? 'page' : undefined}
            >
              {resource.title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
};
