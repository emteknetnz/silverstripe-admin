import { _t } from './i18n';

export type DecodedQuery = { [key: string]: string | DecodedQuery };

const UNSAFE_KEYS = ['__proto__', 'constructor', 'prototype'];

/**
 * Turn a flat querystring into nested objects, as PHP does:
 * `decodeQuery('query[val]=bob')` returns `{ query: { val: 'bob' } }`.
 */
export const decodeQuery = (query: string): DecodedQuery => {
    const result: DecodedQuery = {};
    new URLSearchParams(query.replace(/^\?/, '')).forEach((value, rawKey) => {
        const path = [...rawKey.matchAll(/^[^[]+|\[([^\]]*)\]/g)].map(
            (part) => part[1] ?? part[0],
        );
        if (
            path.length === 0 ||
            path.some((key) => UNSAFE_KEYS.includes(key))
        ) {
            return;
        }
        let target = result;
        path.slice(0, -1).forEach((key) => {
            const next = target[key];
            if (typeof next === 'object') {
                target = next;
                return;
            }
            const created: DecodedQuery = {};
            target[key] = created;
            target = created;
        });
        target[path[path.length - 1]] = value;
    });
    return result;
};

export const fileSize = (size: number): string => {
    let number: number | null = null;
    let metric = '';

    if (size < 1024) {
        number = size;
        metric = 'bytes';
    } else if (size < 1024 * 10) {
        number = Math.round((size / 1024) * 10) / 10;
        metric = 'KB';
    } else if (size < 1024 * 1024) {
        number = Math.round(size / 1024);
        metric = 'KB';
    } else if (size < 1024 * 1024 * 10) {
        number = Math.round((size / (1024 * 1024)) * 10) / 10;
        metric = 'MB';
    } else if (size < 1024 * 1024 * 1024) {
        number = Math.round(size / (1024 * 1024));
        metric = 'MB';
    }
    if ((!number && number !== 0) || !metric) {
        number = Math.round((size / (1024 * 1024 * 1024)) * 10) / 10;
        metric = 'GB';
    }

    if (number === null || Number.isNaN(number)) {
        return _t('Admin.NO_SIZE', 'N/A');
    }
    return `${number} ${metric}`;
};

export const getFileExtension = (filename: string): string =>
    /[.]/.exec(filename) ? filename.replace(/^.+[.]/, '') : '';
