import { cleanup } from '@testing-library/react';
import { afterEach, test } from 'vitest';
import { sharedCases } from './sharedCases';

afterEach(cleanup);

test.each(sharedCases)('$name', async ({ run }) => run('tanstack-form'));
