import type { ReactNode } from 'react';
import createCache from '@emotion/cache';
import { CacheProvider } from '@emotion/react';

export type EmotionCssCacheProviderProps = {
    children?: ReactNode;
};

/**
 * This ensures that Emotion's styles are inserted before ours so we can override
 * the default react-select styling
 */
const EmotionCssCacheProvider = ({
    children,
}: EmotionCssCacheProviderProps) => {
    window.ssReactSelectCache ??= createCache({
        key: 'react-select',
        insertionPoint: document.querySelector('title') ?? undefined,
    });

    return (
        <CacheProvider value={window.ssReactSelectCache}>
            {children}
        </CacheProvider>
    );
};

export default EmotionCssCacheProvider;
