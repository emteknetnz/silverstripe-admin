// Never import client/src/i18n.js here: evaluating it replaces window.ss.i18n and loses its dictionary.

export const _t = (key: string, fallback: string): string =>
    window.ss?.i18n?._t?.(key, fallback) ?? fallback;

export const sprintf = (
    s: string,
    ...params: Array<string | number>
): string => {
    const delegate = window.ss?.i18n?.sprintf;
    if (delegate) {
        return delegate(s, ...params);
    }
    let index = 0;
    return s.replace(/%s/g, (match) => {
        const param = params[index];
        index += 1;
        return param === undefined ? match : String(param);
    });
};

export const inject = (
    s: string,
    map: Record<string, string | number>,
): string => {
    const delegate = window.ss?.i18n?.inject;
    if (delegate) {
        return delegate(s, map);
    }
    return s.replace(/\{([^{}]+)\}/g, (match, name: string) =>
        name in map ? String(map[name]) : match,
    );
};
