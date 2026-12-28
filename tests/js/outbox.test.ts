import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Outbox = typeof import('@/field/outbox');
type Sent = { url: string; uuid: string; fields: Record<string, string> };
let sent: Sent[] = [];
let answer: (s: Sent) => Response | Promise<Response>;
let online = true;

const json = (body: unknown, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });
/** Un module neuf = l'application vient d'être rouverte. La mémoire du téléphone, elle, reste. */
const open = async (): Promise<Outbox> => { vi.resetModules(); return import('@/field/outbox'); };

beforeEach(async () => {
    sent = []; online = true; answer = () => json({ outcome: 'created', ref: 'ABCD-1234' });
    vi.stubGlobal('window', Object.assign(new EventTarget(), { setInterval: () => 0 }));
    vi.stubGlobal('document', Object.assign(new EventTarget(), { cookie: '', hidden: false }));
    vi.stubGlobal('navigator', { get onLine() { return online; } });
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
        if (!online) throw new TypeError('offline');
        const fields = init?.body instanceof FormData ? Object.fromEntries([...init.body.entries()].map(([k, v]) => [k, String(v)])) : {};
        const s = { url, uuid: fields.uuid ?? '', fields };
        sent.push(s);
        return answer(s);
    });
    const { db } = await import('@/field/db');
    for (const i of await db.all<{ uuid: string }>('outbox')) await db.remove('outbox', i.uuid);
});

const report = { severity: 'down', symptom: 'alarm', token: 'x' };

describe('boîte d\'envoi', () => {
    it('garde le signalement sans réseau, même après fermeture, puis l\'envoie une seule fois', async () => {
        online = false;
        const uuid = await (await open()).enqueue('report', 'Couveuse', report);
        const later = await open();
        await later.flush();
        expect(later.outboxSnapshot()).toMatchObject([{ uuid, state: 'queued' }]);
        expect(sent).toHaveLength(0);
        online = true;
        await later.flush();
        await later.flush();
        expect(sent.map((s) => s.uuid)).toEqual([uuid]);
        expect(later.outboxSnapshot()).toMatchObject([{ uuid, state: 'received', ref: 'ABCD-1234' }]);
    });

    it('renvoie avec le même identifiant quand la réponse s\'est perdue', async () => {
        const box = await open();
        let n = 0;
        answer = () => { if (n++ === 0) throw new TypeError('coupure'); return json({ outcome: 'duplicate', ref: 'ABCD-1234' }); };
        const uuid = await box.enqueue('report', 'Couveuse', report);
        await box.flush();
        await box.flush();
        expect(sent.map((s) => s.uuid)).toEqual([uuid, uuid]);
        expect(box.outboxSnapshot()[0]).toMatchObject({ state: 'received' });
    });

    it('envoie les actions dans l\'ordre et s\'arrête au premier échec du serveur', async () => {
        online = false;
        const box = await open();
        for (const action of ['accept', 'start', 'repair']) { await box.enqueue('action', action, { action }); await new Promise((r) => setTimeout(r, 3)); }
        online = true;
        answer = (s) => (s.fields.action === 'start' ? json({}, 500) : json({ outcome: 'applied' }));
        await box.flush();
        expect(sent.map((s) => s.fields.action).slice(0, 2)).toEqual(['accept', 'start']);
        expect(sent.some((s) => s.fields.action === 'repair')).toBe(false);
        answer = () => json({ outcome: 'applied' });
        await box.flush();
        expect(sent.slice(-2).map((s) => s.fields.action)).toEqual(['start', 'repair']);
    });

    it('deux relances en même temps n\'envoient qu\'une fois', async () => {
        online = false;
        const box = await open();
        await box.enqueue('report', 'Couveuse', report);
        online = true;
        await Promise.all([box.flush(), box.flush(), box.flush()]);
        expect(sent).toHaveLength(1);
    });
});

describe('lecture des réponses', () => {
    it.each([[200, 'received', false], [422, 'refused', false], [404, 'refused', false], [401, 'signin', true], [429, 'queued', true], [503, 'queued', true]])('code %i → %s', async (status, state, stop) => {
        const { judge } = await open();
        expect(await judge(json({ message: 'x' }, status))).toMatchObject({ state, stop });
    });
    it('respecte le délai demandé par le serveur', async () => {
        const { judge } = await open();
        expect((await judge(json({}, 429, { 'Retry-After': '7' }))).wait).toBe(7000);
    });
});
