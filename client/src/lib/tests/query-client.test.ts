import { QueryClient } from '@tanstack/react-query';
import { expect, test } from 'vitest';

test('the TanStack Query client resolves from admin and caches a fetched value', async () => {
    const client = new QueryClient();
    const value = await client.fetchQuery({
        queryKey: ['probe'],
        queryFn: () => 'cached',
    });
    expect(value).toBe('cached');
    expect(client.getQueryData(['probe'])).toBe('cached');
});
