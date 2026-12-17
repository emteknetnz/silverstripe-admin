import { Link, useLocation } from 'react-router-dom';
import type { MenuEntry } from '../../contract/types';
import { toRoutePath } from './routePath';

export type MenuProps = { items: MenuEntry[]; routerBase: string };

// The router location has no router base. A section url ends in a slash, and a visit without it still counts.
const isActiveSection = (pathname: string, to: string): boolean => {
    const section = to.replace(/\/$/, '');
    return pathname === section || pathname.startsWith(`${section}/`);
};

export const Menu = ({ items, routerBase }: MenuProps) => {
    const { pathname } = useLocation();
    return (
        <nav className="admin-menu">
            <ul className="admin-menu__list">
                {items.map((item) => {
                    const to = toRoutePath(item.url, routerBase);
                    return (
                        <li key={item.code} className="admin-menu__item">
                            {item.type === 'link' ? (
                                <a className="admin-menu__link" href={item.url}>
                                    {item.title}
                                </a>
                            ) : (
                                <Link
                                    className="admin-menu__link"
                                    to={to}
                                    aria-current={
                                        isActiveSection(pathname, to)
                                            ? 'page'
                                            : undefined
                                    }
                                >
                                    {item.title}
                                </Link>
                            )}
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
};
