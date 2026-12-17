import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { expectConsole } from '../../../../../../../../tests/setup/console-guard';
import {
    REQUEST_ID_HEADER,
    apiCallFinished,
    apiCallStarted,
    clearProbeEvents,
    createRequestId,
    getProbeEvents,
    inFlight,
    logError,
    onIdle,
    probe,
    screenLoadFinished,
    screenLoadStarted,
    type ProbeEvent,
    type TimedProbeEvent,
} from '../index';

const now = 1700000000000;

const mockDebug = () => vi.spyOn(console, 'debug').mockImplementation(() => {});

let debugSpy = mockDebug();

const drain = () => {
    while (inFlight() > 0) {
        apiCallFinished();
    }
    // The screen counter floors at 0, so extra finishes are safe.
    screenLoadFinished();
    screenLoadFinished();
    screenLoadFinished();
};

beforeEach(() => {
    drain();
    clearProbeEvents();
    debugSpy = mockDebug();
});

afterEach(() => {
    drain();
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

test('probe emits when NODE_ENV is development even though DEV is false', () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('NODE_ENV', 'development');
    vi.spyOn(Date, 'now').mockReturnValue(now);
    probe({ type: 'component-load', name: 'x', ms: 1 });
    expect(getProbeEvents()).toEqual([
        { type: 'component-load', name: 'x', ms: 1, t: now },
    ]);
    expect(debugSpy).toHaveBeenCalledTimes(1);
    expect(debugSpy.mock.calls[0]?.[0]).toBe('[ss-probe]');
});

test('probe stays silent when DEV is false and NODE_ENV is production', () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('NODE_ENV', 'production');
    probe({ type: 'component-load', name: 'x', ms: 1 });
    expect(getProbeEvents()).toEqual([]);
    expect(debugSpy).not.toHaveBeenCalled();
});

test('getProbeEvents items carry t', () => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    probe({ type: 'slot-run', slot: 'S', count: 1 });
    const first: TimedProbeEvent | undefined = getProbeEvents()[0];
    const t: number | undefined = first?.t;
    expect(t).toBe(now);
});

test('inFlight starts at 0 and follows started and finished calls', () => {
    const reads: number[] = [inFlight()];
    apiCallStarted();
    apiCallStarted();
    reads.push(inFlight());
    apiCallFinished();
    reads.push(inFlight());
    apiCallFinished();
    reads.push(inFlight());
    expect(reads).toEqual([0, 2, 1, 0]);
});

test('apiCallFinished never takes the count below 0', () => {
    apiCallFinished();
    apiCallFinished();
    expect(inFlight()).toBe(0);
    apiCallStarted();
    expect(inFlight()).toBe(1);
});

test('the counter works when probes do not emit', () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('NODE_ENV', 'production');
    apiCallStarted();
    expect(inFlight()).toBe(1);
    const callback = vi.fn();
    onIdle(callback);
    apiCallFinished();
    expect(inFlight()).toBe(0);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(getProbeEvents()).toEqual([]);
});

test('onIdle with nothing in flight calls back at once', () => {
    const callback = vi.fn();
    const unsubscribe = onIdle(callback);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledWith();
    expect(typeof unsubscribe).toBe('function');
    expect(() => unsubscribe()).not.toThrow();
    apiCallStarted();
    apiCallFinished();
    expect(callback).toHaveBeenCalledTimes(1);
});

test('onIdle with one call in flight waits until it finishes, then fires once', () => {
    apiCallStarted();
    const callback = vi.fn();
    onIdle(callback);
    expect(callback).not.toHaveBeenCalled();
    apiCallFinished();
    expect(callback).toHaveBeenCalledTimes(1);
    apiCallStarted();
    apiCallFinished();
    expect(callback).toHaveBeenCalledTimes(1);
});

test('onIdle waits for the count to reach 0, not for any one call', () => {
    apiCallStarted();
    apiCallStarted();
    const callback = vi.fn();
    onIdle(callback);
    apiCallFinished();
    expect(inFlight()).toBe(1);
    expect(callback).not.toHaveBeenCalled();
    apiCallFinished();
    expect(callback).toHaveBeenCalledTimes(1);
});

test('an unsubscribed onIdle callback never fires', () => {
    apiCallStarted();
    const kept = vi.fn();
    const dropped = vi.fn();
    onIdle(kept);
    const unsubscribe = onIdle(dropped);
    unsubscribe();
    apiCallFinished();
    expect(dropped).not.toHaveBeenCalled();
    expect(kept).toHaveBeenCalledTimes(1);
});

test('logError writes one console.error with the message and the details', () => {
    expectConsole('error', /^Component failed/);
    const detail = new Error('inner');
    const eventsBefore = [...getProbeEvents()];
    logError('Component failed to load', detail, 42);
    const calls = vi.mocked(console.error).mock.calls;
    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual(['Component failed to load', detail, 42]);
    expect(calls[0]?.[1]).toBe(detail);
    expect(getProbeEvents()).toEqual(eventsBefore);
});

test('logError logs outside dev too', () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('NODE_ENV', 'production');
    expectConsole('error', 'boom');
    logError('boom');
    const calls = vi.mocked(console.error).mock.calls;
    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual(['boom']);
});

test('onIdle waits for a pending screen load', () => {
    screenLoadStarted();
    const callback = vi.fn();
    onIdle(callback);
    expect(callback).not.toHaveBeenCalled();
    screenLoadFinished();
    expect(callback).toHaveBeenCalledTimes(1);
    screenLoadStarted();
    screenLoadFinished();
    expect(callback).toHaveBeenCalledTimes(1);
});

test('onIdle waits for the screen load when the API call finishes first', () => {
    apiCallStarted();
    screenLoadStarted();
    const callback = vi.fn();
    onIdle(callback);
    apiCallFinished();
    expect(callback).not.toHaveBeenCalled();
    screenLoadFinished();
    expect(callback).toHaveBeenCalledTimes(1);
});

test('onIdle waits for the API call when the screen load finishes first', () => {
    apiCallStarted();
    screenLoadStarted();
    const callback = vi.fn();
    onIdle(callback);
    screenLoadFinished();
    expect(callback).not.toHaveBeenCalled();
    apiCallFinished();
    expect(callback).toHaveBeenCalledTimes(1);
});

test('screenLoadFinished never takes the screen count below 0', () => {
    screenLoadFinished();
    screenLoadFinished();
    screenLoadStarted();
    const callback = vi.fn();
    onIdle(callback);
    expect(callback).not.toHaveBeenCalled();
    screenLoadFinished();
    expect(callback).toHaveBeenCalledTimes(1);
});
