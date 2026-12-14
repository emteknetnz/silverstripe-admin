import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import {
    REQUEST_ID_HEADER,
    clearProbeEvents,
    createRequestId,
    getProbeEvents,
    probe,
    type ProbeEvent,
} from '../index';

const now = 1700000000000;

const mockDebug = () => vi.spyOn(console, 'debug').mockImplementation(() => {});

let debugSpy = mockDebug();

beforeEach(() => {
    clearProbeEvents();
    debugSpy = mockDebug();
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
});

test('REQUEST_ID_HEADER is the request ID header name', () => {
    expect(REQUEST_ID_HEADER).toBe('X-Request-Id');
});

test('createRequestId gives 16 lowercase hex characters', () => {
    for (let i = 0; i < 100; i++) {
        expect(createRequestId()).toMatch(/^[0-9a-f]{16}$/);
    }
});

test('two createRequestId calls differ', () => {
    const a = createRequestId();
    const b = createRequestId();
    expect(a).not.toBe(b);
});

test('createRequestId draws from crypto.getRandomValues', () => {
    const spy = vi.spyOn(crypto, 'getRandomValues');
    const id = createRequestId();
    expect(spy).toHaveBeenCalled();
    expect(id).toMatch(/^[0-9a-f]{16}$/);
});

test('probe adds t, buffers the event and writes one console.debug line', () => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const event: ProbeEvent = {
        type: 'api-call',
        requestId: '0123456789abcdef',
        method: 'GET',
        url: '/api/pages/1',
        status: 200,
        ms: 12.5,
    };
    probe(event);
    const events = getProbeEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toEqual({ ...event, t: now });
    expect(debugSpy).toHaveBeenCalledTimes(1);
    const args: unknown[] = debugSpy.mock.calls[0];
    expect(args).toHaveLength(2);
    expect(args[0]).toBe('[ss-probe]');
    expect(typeof args[1]).toBe('string');
    const parsed: unknown = JSON.parse(String(args[1]));
    expect(parsed).toEqual({ ...event, t: now });
});

test('probe records every event kind of the union', () => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const events: ProbeEvent[] = [
        {
            type: 'api-call',
            requestId: 'abcdef0123456789',
            method: 'POST',
            url: '/api/x',
            status: 201,
            ms: 3,
        },
        { type: 'component-load', name: 'PageEditor', ms: 40 },
        { type: 'extension-run', name: 'Seo', target: 'PageEditor' },
        { type: 'slot-run', slot: 'Toolbar', count: 2 },
        { type: 'error-boundary', boundary: 'Main', message: 'boom' },
    ];
    events.forEach((event) => probe(event));
    expect(getProbeEvents()).toEqual(
        events.map((event) => ({ ...event, t: now })),
    );
    expect(debugSpy).toHaveBeenCalledTimes(5);
});

test('the buffer keeps the newest 1000 events', () => {
    for (let i = 0; i <= 1000; i++) {
        probe({ type: 'component-load', name: `c${i}`, ms: i });
    }
    const events = getProbeEvents();
    expect(events).toHaveLength(1000);
    expect(events[0]).toMatchObject({ name: 'c1' });
    expect(events[999]).toMatchObject({ name: 'c1000' });
});

test('the buffer holds exactly 1000 events without dropping', () => {
    for (let i = 0; i < 1000; i++) {
        probe({ type: 'component-load', name: `c${i}`, ms: i });
    }
    const events = getProbeEvents();
    expect(events).toHaveLength(1000);
    expect(events[0]).toMatchObject({ name: 'c0' });
});

test('clearProbeEvents empties the buffer', () => {
    probe({ type: 'component-load', name: 'a', ms: 1 });
    probe({ type: 'component-load', name: 'b', ms: 2 });
    expect(getProbeEvents()).toHaveLength(2);
    clearProbeEvents();
    expect(getProbeEvents()).toEqual([]);
    probe({ type: 'slot-run', slot: 'S', count: 1 });
    expect(getProbeEvents()).toHaveLength(1);
});

test('probe does nothing outside dev', () => {
    vi.stubEnv('DEV', false);
    probe({ type: 'component-load', name: 'x', ms: 1 });
    expect(getProbeEvents()).toEqual([]);
    expect(debugSpy).not.toHaveBeenCalled();
});
