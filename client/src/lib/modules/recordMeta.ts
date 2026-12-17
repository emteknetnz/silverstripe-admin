import type { Meta } from '../../contract/types';

const isStatus = (value: unknown): value is NonNullable<Meta['status']> =>
    value === 'draft' ||
    value === 'modified' ||
    value === 'published' ||
    value === 'not_localised';

export const getRecordMeta = (
    record: unknown,
): Pick<Meta, 'className' | 'status'> => {
    if (typeof record !== 'object' || record === null || !('meta' in record)) {
        return {};
    }
    const { meta } = record;
    if (typeof meta !== 'object' || meta === null) {
        return {};
    }
    const className = 'className' in meta ? meta.className : undefined;
    const status = 'status' in meta ? meta.status : undefined;
    return {
        ...(typeof className === 'string' ? { className } : {}),
        ...(isStatus(status) ? { status } : {}),
    };
};
