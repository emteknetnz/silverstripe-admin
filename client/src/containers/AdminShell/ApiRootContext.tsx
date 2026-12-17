import { createContext, useContext } from 'react';
import type { ApiRoot } from '../../contract/types';

export const ApiRootContext = createContext<ApiRoot | null>(null);

export const useApiRoot = (): ApiRoot => {
    const root = useContext(ApiRootContext);
    if (!root) {
        throw new Error('useApiRoot() must be called inside the admin shell');
    }
    return root;
};
