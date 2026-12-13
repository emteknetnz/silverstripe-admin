import { useEffect, useRef } from 'react';
import './AdminShell.css';

export const AdminShell = () => {
    const frameRef = useRef<HTMLElement>(null);

    useEffect(() => {
        // Later epics' scripts wait for this attribute
        frameRef.current
            ?.closest('#shell-root')
            ?.setAttribute('data-ss-ready', 'true');
    }, []);

    return <main className="admin-shell" ref={frameRef} />;
};
