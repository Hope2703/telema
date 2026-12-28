import type Pusher from 'pusher-js';
import { useCallback, useEffect, useRef, useState } from 'react';

export type Reverb = { key: string; host: string; port: number; scheme: string } | null;
export type LiveState = 'connecting' | 'live' | 'poll' | 'offline';

export const POLL_MS = 15_000;
const SAFETY_MS = 60_000;

let client: Promise<Pusher> | null = null;

export function xsrf(): string {
    const m = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]+)/);
    return m?.[1] ? decodeURIComponent(m[1]) : '';
}

function connect(reverb: NonNullable<Reverb>): Promise<Pusher> {
    client ??= import('pusher-js').then(({ default: P }) => new P(reverb.key, {
        cluster: '', wsHost: reverb.host, wsPort: reverb.port, wssPort: reverb.port, forceTLS: reverb.scheme === 'https', enabledTransports: ['ws', 'wss'], disableStats: true,
        channelAuthorization: {
            transport: 'ajax', endpoint: '/broadcasting/auth',
            customHandler: ({ channelName, socketId }, done) => {
                fetch('/broadcasting/auth', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-XSRF-TOKEN': xsrf() }, body: JSON.stringify({ channel_name: channelName, socket_id: socketId }) })
                    .then(async (r) => (r.ok ? done(null, await r.json()) : done(new Error(String(r.status)), null)), (e: Error) => done(e, null));
            },
        },
    }));
    return client;
}

/**
 * Relit « url » dès que le canal annonce un changement. Si le direct est coupé, relit toutes les 15 secondes.
 * Un seul chemin de données : ce que l'écran montre est identique dans les deux cas.
 */
export function useLive<T>(url: string, initial: T | null, channel: string, reverb: Reverb, enabled = true) {
    const [data, setData] = useState<T | null>(initial);
    const [state, setState] = useState<LiveState>(reverb ? 'connecting' : 'poll');
    const [socket, setSocket] = useState(false);
    const latest = useRef(0);

    const refresh = useCallback(async () => {
        const turn = ++latest.current;
        try {
            const r = await fetch(url, { headers: { Accept: 'application/json' }, cache: 'no-store' });
            if (!r.ok) throw new Error(String(r.status));
            const next = (await r.json()) as T;
            // Une réponse lente ne doit pas écraser une plus récente.
            if (turn === latest.current) setData(next);
            setState((s) => (s === 'offline' ? 'poll' : s));
            return next;
        } catch {
            setState('offline');
            return null;
        }
    }, [url]);

    useEffect(() => { if (initial) setData(initial); }, [initial]);

    useEffect(() => {
        if (!enabled || !reverb) return;
        let stop = false;
        let timer = 0;
        let cleanup = () => {};
        void connect(reverb).then((pusher) => {
            if (stop) return;
            const onState = () => setSocket(pusher.connection.state === 'connected');
            const onChange = () => { clearTimeout(timer); timer = window.setTimeout(() => void refresh(), 120); };
            const sub = pusher.subscribe(channel);
            sub.bind('changed', onChange);
            pusher.connection.bind('state_change', onState);
            onState();
            cleanup = () => { sub.unbind('changed', onChange); pusher.connection.unbind('state_change', onState); pusher.unsubscribe(channel); };
        }, () => setSocket(false));
        return () => { stop = true; clearTimeout(timer); cleanup(); };
    }, [channel, enabled, reverb, refresh]);

    useEffect(() => {
        if (!enabled) return;
        setState((s) => (socket ? 'live' : s === 'connecting' ? s : 'poll'));
        const grace = window.setTimeout(() => setState((s) => (s === 'connecting' ? 'poll' : s)), 4000);
        // Même en direct, une relecture lente rattrape un message perdu.
        const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, socket ? SAFETY_MS : POLL_MS);
        const wake = () => { if (!document.hidden) void refresh(); };
        document.addEventListener('visibilitychange', wake);
        window.addEventListener('online', wake);
        return () => { clearTimeout(grace); clearInterval(timer); document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', wake); };
    }, [socket, enabled, refresh]);

    return { data, state: socket && state !== 'offline' ? ('live' as const) : state, refresh };
}

export const LIVE_LABEL: Record<LiveState, string> = { connecting: 'Connexion…', live: 'En direct', poll: 'Actualisé toutes les 15 s', offline: 'Hors ligne : données gardées' };
