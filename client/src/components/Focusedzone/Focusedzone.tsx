import { useRef, useEffect } from 'react';
import type { ReactNode } from 'react';

export type FocusedzoneProps = {
    children?: ReactNode;
    className?: string;
    onClickOut: (event: MouseEvent) => void;
    passBackContainer?: (element: HTMLDivElement | null) => void;
};

/**
 * Wrapper component that fires a handler (`onClickOut`) when a user clicks
 * outside of the component.
 *
 * Example:
 *
 * ```jsx
 *    <Focusedzone onClickOut={handleClickOut}>
 *      <div>... </div>
 *    </Focusedzone>
 * ```
 */
const Focusedzone = ({
    children,
    className = '',
    onClickOut,
    passBackContainer = () => {},
}: FocusedzoneProps) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const wasClicked = useRef(false);

    const setRefs = (element: HTMLDivElement | null) => {
        containerRef.current = element;
        if (typeof passBackContainer === 'function') {
            passBackContainer(element);
        }
    };

    useEffect(() => {
        const element = containerRef.current;
        const handleElementClick = () => {
            wasClicked.current = true;
        };
        const handleDocumentClick = (event: MouseEvent) => {
            if (!wasClicked.current) {
                onClickOut(event);
            }
            wasClicked.current = false;
        };
        if (element) {
            // The click handler on the element runs before the one on the document, by event bubbling
            element.addEventListener('click', handleElementClick);
            document.addEventListener('click', handleDocumentClick);
        }
        return () => {
            if (element) {
                element.removeEventListener('click', handleElementClick);
            }
            document.removeEventListener('click', handleDocumentClick);
        };
    }, [onClickOut]);

    return (
        <div className={className} ref={setRefs}>
            {children}
        </div>
    );
};

export default Focusedzone;
