import { useState, useEffect, useRef, type ComponentType } from 'react';

export type UnsavedChangesLevel = 'none' | 'notice' | 'warning';

export type UnsavedChangesIndicatorState = {
    level: UnsavedChangesLevel;
    elapsedMinutes: number;
};

export type UnsavedChangesIndicatorTimerProps = {
    isDirty?: boolean;
    minutes: { notice?: number; warning?: number };
    UnsavedChangesIndicatorComponent: ComponentType<UnsavedChangesIndicatorState>;
};

const UnsavedChangesIndicatorTimer = ({
    isDirty = false,
    minutes,
    UnsavedChangesIndicatorComponent,
}: UnsavedChangesIndicatorTimerProps) => {
    const [level, setLevel] = useState<UnsavedChangesLevel>('none');
    const startTimeRef = useRef<number | null>(null);
    const [elapsedMinutes, setElapsedMinutes] = useState(0);

    const noticeMin = minutes.notice;
    const warningMin = minutes.warning;

    // Reset if pristine
    if (!isDirty && (level !== 'none' || elapsedMinutes !== 0)) {
        setLevel('none');
        setElapsedMinutes(0);
    }

    useEffect(() => {
        // Do nothing if there are no minutes configured
        if (!noticeMin && !warningMin) {
            // Return a cleanup function that does nothing
            // This is to ensure consistent return type from useEffect() i.e. a cleanup function is always returned
            return () => {};
        }

        if (!isDirty) {
            startTimeRef.current = null;
            return () => {};
        }

        startTimeRef.current ??= Date.now();
        const currentStartTime = startTimeRef.current;

        // Function to check elapsed time and update state
        const checkTimeSinceDirty = () => {
            const now = Date.now();
            const elapsedMs = now - currentStartTime;
            // Current elapsed minutes rounded down
            const currentMinutes = Math.floor(elapsedMs / 60000);
            // Access prev state here so don't need elapsedMinutes in the useEffect dependency array
            setElapsedMinutes((prevElapsedMinutes) => {
                if (currentMinutes > prevElapsedMinutes) {
                    return currentMinutes;
                }
                return prevElapsedMinutes;
            });
            // Set level state
            const warningMs = warningMin ? warningMin * 60000 : null;
            const noticeMs = noticeMin ? noticeMin * 60000 : null;
            if (warningMs && elapsedMs >= warningMs) {
                setLevel('warning');
            } else if (noticeMs && elapsedMs >= noticeMs) {
                setLevel('notice');
            }
        };
        // Start Interval
        const interval = setInterval(checkTimeSinceDirty, 1000);
        // Clear interval on cleanup
        return () => clearInterval(interval);
    }, [isDirty, noticeMin, warningMin]);

    const componentProps = {
        level,
        elapsedMinutes,
    };
    return <UnsavedChangesIndicatorComponent {...componentProps} />;
};

// Export a HOC that wraps a component with UnsavedChangesIndicatorTimer
const withUnsavedChangesIndicatorTimer = (
    WrappedComponent: ComponentType<UnsavedChangesIndicatorState>,
) => {
    const WithTimer = (
        props: Omit<
            UnsavedChangesIndicatorTimerProps,
            'UnsavedChangesIndicatorComponent'
        >,
    ) => (
        <UnsavedChangesIndicatorTimer
            {...props}
            UnsavedChangesIndicatorComponent={WrappedComponent}
        />
    );
    return WithTimer;
};
export { withUnsavedChangesIndicatorTimer };

export default UnsavedChangesIndicatorTimer;
