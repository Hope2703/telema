import { xsrf } from '@/shared/live';
import { db } from './db';

/**
 * Boîte d'envoi. Règle simple : on écrit d'abord sur le téléphone, on envoie ensuite.
 * Chaque envoi porte un identifiant créé ici ; le serveur ignore un identifiant déjà reçu.
 * On peut donc renvoyer autant de fois qu'il faut, sans jamais créer de doublon.
 */
export type OutboxState = 'queued' | 'sending' | 'received' | 'refused' | 'signin';
export type OutboxItem = {
    uuid: string;
    kind: 'report' | 'action';
    title: string;
    fields: Record<string, string>;
    photo?: ArrayBuffer;
    createdAt: string;
    state: OutboxState;
    attempts: number;
    outcome?: string;
    ref?: string;
    error?: string;
    receivedAt?: string;
};

const URLS = { report: '/public/reports', action: '/terrain/actions' } as const;
const RETRY_MS = 20_000;
const KEEP_RECEIVED_MS = 24 * 3600_000;

const listeners = new Set<() => void>();
let items: OutboxItem[] = [];
let flushing: Promise<void> | null = null;
let again = false;
let forcedOffline = false;
let retryAt = 0;

export const outboxSnapshot = () => items;
export function subscribeOutbox(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
export const isOnline = () => !forcedOffline && navigator.onLine;

/** Interrupteur « couper le réseau » de /demo : bloque tous les échanges de ce téléphone. */
export function setForcedOffline(value: boolean) {
    forcedOffline = value;
    window.dispatchEvent(new Event(value ? 'offline' : 'online'));
}

export async function request(url: string, init?: RequestInit): Promise<Response> {
    if (forcedOffline) throw new TypeError('offline');
    return fetch(url, { cache: 'no-store', ...init, headers: { Accept: 'application/json', ...init?.headers } });
}

async function reload() {
    items = (await db.all<OutboxItem>('outbox')).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    listeners.forEach((fn) => fn());
}

async function save(item: OutboxItem) {
    await db.put('outbox', item);
    await reload();
}

export async function enqueue(kind: OutboxItem['kind'], title: string, fields: Record<string, string>, photo?: Blob | null): Promise<string> {
    const item: OutboxItem = { uuid: crypto.randomUUID?.() ?? fallbackUuid(), kind, title, fields, createdAt: new Date().toISOString(), state: 'queued', attempts: 0 };
    if (photo) item.photo = await photo.arrayBuffer();
    await save(item);
    void flush();
    wakeLater();
    return item.uuid;
}

/** Demande au navigateur de réveiller le service worker au retour du réseau, même page fermée. Absent sur iPhone et Firefox. */
function wakeLater() {
    if (forcedOffline) return;
    void navigator.serviceWorker?.ready.then((r) => (r as unknown as { sync?: { register(tag: string): Promise<void> } }).sync?.register('telema-envoi')).catch(() => {});
}

/** crypto.randomUUID n'existe pas sur une page http:// ouverte depuis un téléphone (réseau local). */
export function fallbackUuid(): string {
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6]! & 0x0f) | 0x40;
    b[8] = (b[8]! & 0x3f) | 0x80;
    const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export async function discard(uuid: string) {
    await db.remove('outbox', uuid);
    await reload();
}

export async function retry(uuid: string) {
    const item = items.find((i) => i.uuid === uuid);
    if (item) await save({ ...item, state: 'queued', error: undefined });
    retryAt = 0;
    await flush();
}

export type Verdict = { state: OutboxState; stop: boolean; wait?: number; outcome?: string; ref?: string; error?: string };

/** Que faire de la réponse ? Seul un refus définitif sort de la file sans succès. */
export async function judge(r: Response): Promise<Verdict> {
    const body = (await r.json().catch(() => ({}))) as { outcome?: string; ref?: string; message?: string; errors?: Record<string, string[]> };
    if (r.ok) return { state: 'received', stop: false, outcome: body.outcome, ref: body.ref };
    if (r.status === 401 || r.status === 419) return { state: 'signin', stop: true };
    if (r.status === 429) return { state: 'queued', stop: true, wait: Number(r.headers.get('Retry-After') ?? 60) * 1000 };
    if (r.status >= 500 || r.status === 408) return { state: 'queued', stop: true };
    const error = r.status === 404 ? 'Machine ou panne inconnue du serveur.' : r.status === 413 ? 'Photo trop lourde.' : (Object.values(body.errors ?? {})[0]?.[0] ?? body.message ?? 'Refusé par le serveur.');
    return { state: 'refused', stop: false, error };
}

async function send(item: OutboxItem): Promise<Verdict> {
    const build = () => {
        const form = new FormData();
        for (const [k, v] of Object.entries(item.fields)) form.set(k, v);
        form.set('uuid', item.uuid);
        form.set('happened_at', item.createdAt);
        form.set('client_now', new Date().toISOString());
        if (item.photo) form.set('photo', new Blob([item.photo], { type: 'image/jpeg' }), 'photo.jpg');
        return form;
    };
    const post = () => request(URLS[item.kind], { method: 'POST', body: build(), headers: item.kind === 'action' ? { 'X-XSRF-TOKEN': xsrf() } : {}, signal: AbortSignal.timeout(45_000) });
    try {
        let r = await post();
        if (r.status === 419) {
            // Jeton de session périmé après une longue coupure : on en prend un neuf, puis on renvoie une fois.
            const fresh = await request('/terrain/donnees');
            if (fresh.ok) r = await post();
        }
        return await judge(r);
    } catch {
        return { state: 'queued', stop: true };
    }
}

async function pass() {
    await reload();
    for (const old of items) {
        if (old.state === 'received' && Date.now() - new Date(old.receivedAt ?? old.createdAt).getTime() > KEEP_RECEIVED_MS) await db.remove('outbox', old.uuid);
    }
    // « sending » au démarrage : l'application a été fermée pendant l'envoi. On renvoie, le serveur dédoublonne.
    for (const item of items.filter((i) => i.state !== 'received' && i.state !== 'refused')) {
        if (!isOnline()) break;
        await save({ ...item, state: 'sending', attempts: item.attempts + 1 });
        const v = await send(item);
        if (v.wait) retryAt = Date.now() + v.wait;
        await save({ ...item, attempts: item.attempts + 1, state: v.state, outcome: v.outcome, ref: v.ref, error: v.error, ...(v.state === 'received' ? { receivedAt: new Date().toISOString(), photo: undefined } : {}) });
        if (v.stop) break;
    }
    await reload();
}

export function flush(): Promise<void> {
    if (Date.now() < retryAt) return Promise.resolve();
    if (flushing) { again = true; return flushing; }
    // Un seul onglet envoie à la fois, pour garder l'ordre des actions.
    const locked = () => (navigator.locks ? navigator.locks.request('telema-outbox', pass) : pass());
    flushing = (async () => {
        do { again = false; await locked(); } while (again);
    })().catch(() => {}).finally(() => { flushing = null; });
    return flushing;
}

/** Relances : à l'ouverture, au retour du réseau, au retour sur l'écran, puis régulièrement s'il reste des envois. */
export function startOutbox() {
    void reload().then(flush);
    window.addEventListener('online', () => void flush());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void flush(); });
    window.setInterval(() => { if (items.some((i) => i.state === 'queued' || i.state === 'signin')) void flush(); }, RETRY_MS);
}
