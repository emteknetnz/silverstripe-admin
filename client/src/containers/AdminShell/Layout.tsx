import { Outlet } from 'react-router-dom';
import type { Menu as MenuData } from '../../contract/types';
import { DirtyRegistryProvider } from '../../lib/form/dirty';
import ToastsContainer from '../ToastsContainer/ToastsContainer';
import { Menu } from './Menu';
import { UnsavedGuard } from './UnsavedGuard';

export type LayoutProps = { menu: MenuData; routerBase: string };

export const Layout = ({ menu, routerBase }: LayoutProps) => (
  <DirtyRegistryProvider>
    <div className="admin-shell">
      <Menu items={menu.items} routerBase={routerBase} />
      <main className="admin-shell__screen">
        <Outlet />
      </main>
      <UnsavedGuard />
      <ToastsContainer />
    </div>
  </DirtyRegistryProvider>
);
