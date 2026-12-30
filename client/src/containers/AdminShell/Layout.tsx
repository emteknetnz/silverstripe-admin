import { Outlet } from 'react-router-dom';
import type { Menu as MenuData } from '../../contract/types';
import { DirtyRegistryProvider } from '../../lib/form/dirty';
import ToastsContainer from '../ToastsContainer/ToastsContainer';
import { Menu } from './Menu';
import { ModalHost } from './ModalHost';
import { ShellUser } from './ShellUser';
import { UnsavedGuard } from './UnsavedGuard';

export type LayoutProps = { menu: MenuData; routerBase: string };

export const Layout = ({ menu, routerBase }: LayoutProps) => (
  <DirtyRegistryProvider>
    <div className="admin-shell">
      <div className="admin-shell__side">
        <ShellUser />
        <Menu items={menu.items} routerBase={routerBase} />
      </div>
      <main className="admin-shell__screen">
        <Outlet />
      </main>
      <UnsavedGuard />
      <ToastsContainer />
      <ModalHost />
    </div>
  </DirtyRegistryProvider>
);
