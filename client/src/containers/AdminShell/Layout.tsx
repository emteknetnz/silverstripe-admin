import { Outlet } from 'react-router-dom';
import type { Menu as MenuData } from '../../contract/types';
import ToastsContainer from '../ToastsContainer/ToastsContainer';
import { Menu } from './Menu';

export type LayoutProps = { menu: MenuData; routerBase: string };

export const Layout = ({ menu, routerBase }: LayoutProps) => (
    <div className="admin-shell">
        <Menu items={menu.items} routerBase={routerBase} />
        <main className="admin-shell__screen">
            <Outlet />
        </main>
        <ToastsContainer />
    </div>
);
