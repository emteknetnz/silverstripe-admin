interface SsI18n {
    _t: (key: string, fallback: string) => string;
    sprintf: (s: string, ...params: Array<string | number>) => string;
    inject: (s: string, map: Record<string, string | number>) => string;
}

interface Window {
    ss?: { i18n?: Partial<SsI18n> };
    ssReactSelectCache?: import('@emotion/cache').EmotionCache;
}
