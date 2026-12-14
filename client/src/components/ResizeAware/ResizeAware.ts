import {
    createElement,
    type ElementType,
    type ReactNode,
    Children,
    cloneElement,
    isValidElement,
    useState,
    useCallback,
    useEffect,
} from 'react';

export type ResizeSizes = {
    width: number | undefined;
    height: number | undefined;
};

export type ResizeAwareProps = {
    children?: ReactNode | ((sizes: ResizeSizes) => ReactNode);
    onlyEvent?: boolean;
    component?: ElementType;
    onResize?: (sizes: { width: number; height: number }) => void;
    widthPropName?: string;
    heightPropName?: string;
    [prop: string]: unknown;
};

type SizeHandler = (sizes: { width: number; height: number }) => void;

const createObservation = (initialOnResize?: SizeHandler) => {
    let observer: ResizeObserver | null = null;
    let onResize = initialOnResize;
    return {
        setOnResize: (handler?: SizeHandler) => {
            onResize = handler;
        },
        notify: (sizes: { width: number; height: number }) => {
            onResize?.(sizes);
        },
        start: (node: HTMLElement, onSizes: SizeHandler) => {
            // jsdom has no ResizeObserver
            if (typeof ResizeObserver === 'undefined') {
                return;
            }
            observer = new ResizeObserver((entries) => {
                entries.forEach((entry) => {
                    const { width, height } = entry.contentRect;
                    onSizes({ width, height });
                });
            });
            observer.observe(node);
        },
        stop: () => {
            observer?.disconnect();
            observer = null;
        },
    };
};

/**
 * Can be wrapped around a component to detect dimension changes.
 */
const ResizeAware = ({
    children,
    onlyEvent,
    component = 'div',
    onResize,
    widthPropName = 'width',
    heightPropName = 'height',
    ...props
}: ResizeAwareProps) => {
    // Consolidate size into a single state object to prevent double re-renders
    const [sizes, setSizes] = useState<ResizeSizes>({
        width: undefined,
        height: undefined,
    });

    // Not a ref: the lint rules forbid passing on a function that reads a ref as a prop
    const [observation] = useState(() => createObservation(onResize));

    // The observer callback reads the latest onResize without being restarted when the prop changes
    useEffect(() => {
        observation.setOnResize(onResize);
    }, [observation, onResize]);

    // Shared resize handler
    const handleResize = useCallback(
        (newSizes: { width: number; height: number }) => {
            setSizes((prevSizes) => {
                if (
                    prevSizes.width === newSizes.width &&
                    prevSizes.height === newSizes.height
                ) {
                    // Bail out if dimensions haven't changed
                    return prevSizes;
                }
                return { width: newSizes.width, height: newSizes.height };
            });

            observation.notify(newSizes);
        },
        [observation],
    );

    // Use a Callback Ref to manage the node and the observer.
    // This is safer than useEffect because it reacts immediately when the DOM node exists.
    const handleNode = useCallback(
        (node: HTMLElement | null) => {
            observation.stop();

            if (node) {
                observation.start(node, handleResize);

                // Trigger initial sizing event (mimicking componentDidMount from original)
                const initialSizes = {
                    width: node.offsetWidth,
                    height: node.offsetHeight,
                };
                handleResize(initialSizes);
            }
        },
        [handleResize, observation],
    );

    // Cleanup on unmount (failsafe)
    useEffect(() => observation.stop, [observation]);

    const hasCustomComponent = typeof component !== 'string';
    const childSizes = {
        [widthPropName]: sizes.width,
        [heightPropName]: sizes.height,
    };
    const nodeProps = hasCustomComponent
        ? { getRef: handleNode, ...childSizes }
        : { ref: handleNode };

    return createElement(
        component,
        // A custom component takes the node through getRef, a tag name through ref
        { ...nodeProps, ...props },
        typeof children === 'function'
            ? children({ width: sizes.width, height: sizes.height })
            : Children.map(children, (child) =>
                  isValidElement<Record<string, unknown>>(child)
                      ? cloneElement(child, !onlyEvent ? childSizes : undefined)
                      : child,
              ),
    );
};

export default ResizeAware;
