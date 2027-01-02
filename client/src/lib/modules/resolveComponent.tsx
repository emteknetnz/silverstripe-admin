import { Suspense, type ComponentType } from 'react';
import { ComponentBoundary } from '../../containers/AdminShell/ComponentBoundary';
import { _t } from '../i18n';
import { LoadedFile } from './LoadedFile';

type Resolved = ComponentType<Record<string, unknown>>;

const components = new Map<string, Resolved>();

const readComponentUrl = (className: string): string | null => {
  const parsed: unknown = JSON.parse(document.getElementById('ss-boot')?.textContent ?? 'null');
  if (typeof parsed !== 'object' || parsed === null || !('registry' in parsed)) {
    return null;
  }
  const { registry } = parsed;
  if (typeof registry !== 'object' || registry === null) {
    return null;
  }
  const url: unknown = Object.getOwnPropertyDescriptor(registry, className)?.value;
  return typeof url === 'string' ? url : null;
};

const createComponent = (url: string): Resolved => {
  const ResolvedComponent = (props: Record<string, unknown>) => (
    <ComponentBoundary
      url={url}
      fallback={
        <div className="alert alert-danger" role="alert">
          {_t('Admin.COMPONENT_LOAD_FAILED', 'This component could not be loaded.')}
        </div>
      }
    >
      <Suspense fallback={<p>{_t('Admin.LOADING', 'Loading...')}</p>}>
        <LoadedFile url={url} fileProps={props} />
      </Suspense>
    </ComponentBoundary>
  );
  return ResolvedComponent;
};

/** The component that the registry names for a PHP class, with no inheritance, or null */
export const resolveComponent = (
  className: string,
): ComponentType<Record<string, unknown>> | null => {
  const url = readComponentUrl(className);
  if (url === null) {
    return null;
  }
  // One object per URL, so a caller can call this during a render without a remount
  const component = components.get(url) ?? createComponent(url);
  components.set(url, component);
  return component;
};
