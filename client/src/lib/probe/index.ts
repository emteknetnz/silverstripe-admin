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

let events: ProbeEvent[] = [];

export const createRequestId = (): string => {
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(
        '',
    );
};

export const probe = (event: ProbeEvent): void => {
    if (!import.meta.env.DEV) {
        return;
    }
    const eventWithTime = { ...event, t: Date.now() };
    events.push(eventWithTime);
    if (events.length > MAX_EVENTS) {
        events.shift();
    }
    console.debug('[ss-probe]', JSON.stringify(eventWithTime));
};

export const getProbeEvents = (): readonly ProbeEvent[] => events;

export const clearProbeEvents = (): void => {
    events = [];
};
