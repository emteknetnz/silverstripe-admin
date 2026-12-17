import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { configureApi } from '../../../lib/api/api';
import { apiCallFinished, inFlight } from '../../../lib/probe';
import { SudoPrompt } from '../SudoPrompt';

const fetchMock = vi.fn<typeof fetch>();

const drain = () => {
    while (inFlight() > 0) {
        apiCallFinished();
    }
};

const renderPrompt = (onConfirmed = vi.fn()) => {
    render(
        <QueryClientProvider client={new QueryClient()}>
            <SudoPrompt onConfirmed={onConfirmed} />
        </QueryClientProvider>,
    );
    return onConfirmed;
};

const submit = async (password: string) => {
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/password/i), password);
    await user.click(screen.getByRole('button', { name: /confirm/i }));
};

beforeEach(() => {
    drain();
    configureApi({ apiUrl: '/admin/api', csrfToken: 'tok-1' });
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    drain();
});

test('SudoPrompt renders a labelled password field and a confirm button', () => {
    renderPrompt();
    const field = screen.getByLabelText(/password/i);
    expect(field.tagName).toBe('INPUT');
    expect(field.getAttribute('type')).toBe('password');
    expect(screen.getByRole('button', { name: /confirm/i })).toBeDefined();
    expect(fetchMock).not.toHaveBeenCalled();
});

test('SudoPrompt sends the password and calls onConfirmed on 204', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    const onConfirmed = renderPrompt();
    await submit('secret-pass');
    await waitFor(() => expect(onConfirmed).toHaveBeenCalledTimes(1));
    expect(onConfirmed).toHaveBeenCalledWith();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('/admin/api/framework/sudo-mode');
    expect(init?.method).toBe('POST');
    expect(init?.body).toBe(JSON.stringify({ password: 'secret-pass' }));
    expect(new Headers(init?.headers).get('X-SecurityID')).toBe('tok-1');
});

test('SudoPrompt shows the 422 message on the field and does not confirm', async () => {
    fetchMock.mockResolvedValueOnce(
        new Response(
            JSON.stringify({
                status: 'error',
                errors: [
                    {
                        type: 'error',
                        code: 'validation_failed',
                        value: 'The password is not correct.',
                        field: 'password',
                    },
                ],
            }),
            { status: 422, headers: { 'Content-Type': 'application/json' } },
        ),
    );
    const onConfirmed = renderPrompt();
    await submit('wrong');
    const message = await screen.findByText('The password is not correct.');
    expect(message).toBeDefined();
    const field = screen.getByLabelText(/password/i);
    const describedBy = (field.getAttribute('aria-describedby') ?? '').split(
        ' ',
    );
    expect(describedBy).toContain(message.id);
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(onConfirmed).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
});
