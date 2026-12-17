import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import Toasts, { type ToastEntry } from '../../components/Toasts/Toasts';
import type { ToastType } from '../../components/Toasts/Toast';
import type { ToastActionDefinition } from '../../components/Toasts/ToastActions';

const STAY_TIME_MS = 6000;
const FADEOUT_TIME_MS = 1200;

export type ToastOptions = {
    text: string;
    type?: ToastType;
    actions?: ToastActionDefinition[];
    stay?: boolean;
};

export type ToastsApi = {
    toasts: ToastEntry[];
    toast: (entry: ToastOptions) => string;
    dismiss: (id: string) => void;
};

type ToastsContextValue = ToastsApi & {
    pause: () => void;
    resume: () => void;
};

type Timer = ReturnType<typeof setTimeout>;

const ToastsContext = createContext<ToastsContextValue | null>(null);

const useToastsContext = (): ToastsContextValue => {
    const context = useContext(ToastsContext);
    if (!context) {
        throw new Error('useToasts() must be called inside a ToastsProvider');
    }
    return context;
};

/**
 * Holds the toasts. Toasts that are not set to stay are dismissed after
 * STAY_TIME_MS, unless the area is paused.
 */
export const ToastsProvider = ({ children }: { children: ReactNode }) => {
    const [toasts, setToasts] = useState<ToastEntry[]>([]);
    const counter = useRef(0);
    const isPaused = useRef(false);
    // Ids of toasts waiting to be dismissed by time, scheduled or not
    const pending = useRef(new Set<string>());
    const dismissTimers = useRef(new Map<string, Timer>());
    const removeTimers = useRef(new Map<string, Timer>());

    const clearDismissTimer = useCallback((id: string) => {
        clearTimeout(dismissTimers.current.get(id));
        dismissTimers.current.delete(id);
    }, []);

    const dismiss = useCallback(
        (id: string) => {
            pending.current.delete(id);
            clearDismissTimer(id);
            setToasts((current) =>
                current.map((entry) =>
                    entry.id === id ? { ...entry, dismissed: true } : entry,
                ),
            );
            if (removeTimers.current.has(id)) {
                return;
            }
            removeTimers.current.set(
                id,
                setTimeout(() => {
                    removeTimers.current.delete(id);
                    setToasts((current) =>
                        current.filter((entry) => entry.id !== id),
                    );
                }, FADEOUT_TIME_MS),
            );
        },
        [clearDismissTimer],
    );

    const scheduleDismissal = useCallback(
        (id: string) => {
            clearDismissTimer(id);
            dismissTimers.current.set(
                id,
                setTimeout(() => dismiss(id), STAY_TIME_MS),
            );
        },
        [clearDismissTimer, dismiss],
    );

    const toast = useCallback(
        ({ text, type = 'notice', actions, stay = false }: ToastOptions) => {
            counter.current += 1;
            const id = `toast-${counter.current}`;
            setToasts((current) => [
                ...current,
                { id, text, type, actions, dismissed: false },
            ]);
            if (!stay) {
                pending.current.add(id);
                if (!isPaused.current) {
                    scheduleDismissal(id);
                }
            }
            return id;
        },
        [scheduleDismissal],
    );

    const pause = useCallback(() => {
        isPaused.current = true;
        pending.current.forEach(clearDismissTimer);
    }, [clearDismissTimer]);

    const resume = useCallback(() => {
        isPaused.current = false;
        pending.current.forEach(scheduleDismissal);
    }, [scheduleDismissal]);

    useEffect(() => {
        const dismissing = dismissTimers.current;
        const removing = removeTimers.current;
        return () => {
            dismissing.forEach(clearTimeout);
            removing.forEach(clearTimeout);
        };
    }, []);

    const value = useMemo(
        () => ({ toasts, toast, dismiss, pause, resume }),
        [toasts, toast, dismiss, pause, resume],
    );

    return (
        <ToastsContext.Provider value={value}>
            {children}
        </ToastsContext.Provider>
    );
};

export const useToasts = (): ToastsApi => {
    const { toasts, toast, dismiss } = useToastsContext();
    return useMemo(
        () => ({ toasts, toast, dismiss }),
        [toasts, toast, dismiss],
    );
};

/**
 * Renders the toasts of the nearest ToastsProvider.
 */
const ToastsContainer = () => {
    const { toasts, dismiss, pause, resume } = useToastsContext();
    return (
        <Toasts
            toasts={toasts}
            onDismiss={dismiss}
            onPause={pause}
            onResume={resume}
        />
    );
};

export default ToastsContainer;
