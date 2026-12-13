import { createRoot, type Root } from 'react-dom/client';
import { AdminShell } from '../containers/AdminShell/AdminShell';

let shellRoot: Root | undefined;

export const bootShell = (): void => {
    if (shellRoot) {
        return;
    }
    const container = document.getElementById('shell-root');
    if (!container) {
        throw new Error(
            'The shell page has no #shell-root element to mount into',
        );
    }
    shellRoot = createRoot(container);
    shellRoot.render(<AdminShell />);
};
