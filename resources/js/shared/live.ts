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
 * Appelle « onChange » dès que le canal annonce un changement. Si le direct est coupé, l'appelle toutes les 15 secondes.
 * Un seul chemin de données : ce que l'écran montre est identique dans les deux cas.
 */
export function useSignal(channel: string, reverb: Reverb, onChange: () => unknown): boolean {
    const [socket, setSocket] = useState(false);
    const latest = useRef(onChange);
    latest.current = onChange;

    useEffect(() => {
        if (!reverb || !channel) return;
        let stop = false;
        let timer = 0;
        let cleanup = () => {};
        void connect(reverb).then((pusher) => {
            if (stop) return;
            let was = false;
            const onState = () => {
                const now = pusher.connection.state === 'connected';
                // Le direct revient : on rattrape ce qui a pu être manqué.
                if (now && !was) void latest.current();
                was = now;
                setSocket(now);
            };
            const changed = () => { clearTimeout(timer); timer = window.setTimeout(() => void latest.current(), 120); };
            const sub = pusher.subscribe(channel);
            sub.bind('changed', changed);
            pusher.connection.bind('state_change', onState);
            onState();
            cleanup = () => { sub.unbind('changed', changed); pusher.connection.unbind('state_change', onState); pusher.unsubscribe(channel); };
        }, () => setSocket(false));
        return () => { stop = true; clearTimeout(timer); cleanup(); };
    }, [channel, reverb]);

    useEffect(() => {
        const wake = () => { if (!document.hidden) void latest.current(); };
        // Même en direct, une relecture lente rattrape un message perdu.
        const timer = window.setInterval(wake, socket ? SAFETY_MS : POLL_MS);
        document.addEventListener('visibilitychange', wake);
        window.addEventListener('online', wake);
        return () => { clearInterval(timer); document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', wake); };
    }, [socket]);

    return socket;
}

/** Comme useSignal, avec la lecture et la garde des données. */
export function useLive<T>(url: string, initial: T | null, channel: string, reverb: Reverb) {
    const [data, setData] = useState<T | null>(initial);
    const [failed, setFailed] = useState(false);
    const [settled, setSettled] = useState(false);
    const turns = useRef(0);

    const refresh = useCallback(async () => {
        const turn = ++turns.current;
        try {
            const r = await fetch(url, { headers: { Accept: 'application/json' }, cache: 'no-store' });
            if (!r.ok) throw new Error(String(r.status));
            const next = (await r.json()) as T;
            // Une réponse lente ne doit pas écraser une plus récente.
            if (turn === turns.current) { setData(next); setFailed(false); }
            return next;
        } catch {
            if (turn === turns.current) setFailed(true);
            return null;
        }
    }, [url]);

    useEffect(() => { if (initial) { turns.current++; setData(initial); } else void refresh(); }, [initial, refresh]);
    useEffect(() => { const t = window.setTimeout(() => setSettled(true), 4000); return () => clearTimeout(t); }, []);

    const socket = useSignal(channel, reverb, refresh);
    const state: LiveState = failed ? 'offline' : socket ? 'live' : reverb && !settled ? 'connecting' : 'poll';
    return { data, state, refresh };
}

export const LIVE_LABEL: Record<LiveState, string> = { connecting: 'Connexion…', live: 'En direct', poll: 'Actualisé toutes les 15 s', offline: 'Hors ligne : données gardées' };
