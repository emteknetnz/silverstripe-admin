import { useEffect, useRef } from 'react';
import { onIdle } from '../../lib/probe';
import './AdminShell.css';

export const AdminShell = () => {
    const frameRef = useRef<HTMLElement>(null);

    useEffect(() => {
        // Later epics' scripts wait for this attribute
        const root = frameRef.current?.closest('#shell-root');
        return onIdle(() => root?.setAttribute('data-ss-ready', 'true'));
    }, []);

    return <main className="admin-shell" ref={frameRef} />;
};
