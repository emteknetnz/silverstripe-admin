export const REQUEST_ID_HEADER = 'X-Request-Id';

const MAX_EVENTS = 1000;

export type ProbeEvent =
    | {
          type: 'api-call';
          requestId: string;
          method: string;
          url: string;
          status: number;
          ms: number;
      }
    | { type: 'component-load'; name: string; ms: number }
    | { type: 'extension-run'; name: string; target: string }
    | { type: 'slot-run'; slot: string; count: number }
    | { type: 'error-boundary'; boundary: string; message: string };

export type TimedProbeEvent = ProbeEvent & { t: number };

let events: TimedProbeEvent[] = [];
let pending = 0;
let pendingScreens = 0;
let idleCallbacks: Array<() => void> = [];

export const createRequestId = (): string => {
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(
        '',
    );
};

export const probe = (event: ProbeEvent): void => {
    if (!import.meta.env.DEV && process.env.NODE_ENV !== 'development') {
        return;
    }
    const eventWithTime: TimedProbeEvent = { ...event, t: Date.now() };
    events.push(eventWithTime);
    if (events.length > MAX_EVENTS) {
        events.shift();
    }
    console.debug('[ss-probe]', JSON.stringify(eventWithTime));
};

export const getProbeEvents = (): readonly TimedProbeEvent[] => events;

export const clearProbeEvents = (): void => {
    events = [];
};

export const inFlight = (): number => pending;

export const apiCallStarted = (): void => {
    pending += 1;
};

const flushIdle = (): void => {
    if (pending === 0 && pendingScreens === 0) {
        const callbacks = idleCallbacks;
        idleCallbacks = [];
        callbacks.forEach((callback) => callback());
    }
};

export const apiCallFinished = (): void => {
    pending = Math.max(0, pending - 1);
    flushIdle();
};

export const screenLoadStarted = (): void => {
    pendingScreens += 1;
};

export const screenLoadFinished = (): void => {
    pendingScreens = Math.max(0, pendingScreens - 1);
    flushIdle();
};

export const logError = (message: string, ...details: unknown[]): void => {
    console.error(message, ...details);
};

export const onIdle = (callback: () => void): (() => void) => {
    if (pending === 0 && pendingScreens === 0) {
        callback();
        return () => {};
    }
    idleCallbacks.push(callback);
    return () => {
        idleCallbacks = idleCallbacks.filter((item) => item !== callback);
    };
};
