import { Component, type ErrorInfo, type ReactNode } from 'react';
import { forgetComponent } from '../../lib/modules/moduleLoader';
import { logError, probe } from '../../lib/probe';
import { isSabotaged } from '../../lib/sabotage';

export type ComponentBoundaryProps = {
  fallback: ReactNode;
  /** The component's file, forgotten after a failure. None for a component that no file holds */
  url?: string;
  phpClass?: string;
  children?: ReactNode;
};

type State = { hasError: boolean };

export class ComponentBoundary extends Component<ComponentBoundaryProps, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    const { url, phpClass } = this.props;
    // the boundary no longer renders the rejected lazy, so the next mount can import afresh
    if (url !== undefined) {
      forgetComponent(url);
    }
    const owner = phpClass ? ` of ${phpClass}` : '';
    const subject = url === undefined ? 'A dialog' : `The component file ${url}${owner}`;
    logError(`${subject} failed to render`, error);
    probe({
      type: 'error-boundary',
      boundary: url ?? 'dialog',
      message: info.componentStack ?? error.message,
    });
  }

  render() {
    // Jig sabotage switch, removed before the pull requests (see Sabotage)
    if (isSabotaged('boundary-renders-children')) {
      return this.props.children;
    }
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

export default ComponentBoundary;
