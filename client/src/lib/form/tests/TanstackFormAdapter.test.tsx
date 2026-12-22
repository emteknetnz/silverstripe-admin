import { cleanup } from '@testing-library/react';
import { afterEach, test } from 'vitest';
import { TanstackFormAdapter } from '../TanstackFormAdapter';
import { sharedCases } from './sharedCases';

afterEach(cleanup);

test.each(sharedCases)('$name', async ({ run }) => run(TanstackFormAdapter));
