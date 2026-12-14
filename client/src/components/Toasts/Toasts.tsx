import { useState } from 'react';
import Toast, { type ToastProps } from './Toast';

/** Time in milliseconds to wait before we action the pause/resume calls. */
const debounceTime = 100;

export type ToastEntry = Omit<ToastProps, 'onDismiss'> & { id: string };

export type ToastsProps = {
    toasts: ToastEntry[];
    onDismiss: (id: string) => void;
    onPause: () => void;
    onResume: () => void;
};

/**
 * Display a list of toasts notifications in the top right corner.
 */
const Toasts = ({ toasts, onDismiss, onPause, onResume }: ToastsProps) => {
    // This timeout is used to debounce the pause/resume calls
    const [timeoutRef, setTimeoutRef] = useState<
        ReturnType<typeof setTimeout> | undefined
    >(undefined);

    const debounce = (fn: () => void) => () => {
        if (timeoutRef) {
            clearTimeout(timeoutRef);
        }
        setTimeoutRef(setTimeout(fn, debounceTime));
    };

    const pause = debounce(onPause);
    const resume = debounce(onResume);

    // We want to pause and resume the dismissal of our toast when they get and loose focus
    // or are moused over/out.
    const handlers = {
        onMouseEnter: pause,
        onFocus: pause,
        onMouseLeave: resume,
        onBlur: resume,
    };

    return (
        <div
            className="toasts"
            aria-live="polite"
            aria-atomic="true"
            {...handlers}
        >
            <div className="toasts__wrapper">
                {toasts.map(({ id, ...toast }) => (
                    <Toast
                        key={id}
                        {...toast}
                        onDismiss={() => onDismiss(id)}
                    />
                ))}
            </div>
        </div>
    );
};

export default Toasts;
