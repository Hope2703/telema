import { parseLabel } from '@/field/CodeEntry';
import type { OutboxItem } from '@/field/outbox';
import { mainAction, withPending, type Intervention } from '@/field/pending';
import { hours, percent, plural } from '@/shared/text';
import { describe, expect, it } from 'vitest';

const base = { ref: 'A', status: 'assigned', mine: true, accepted: false, parts: [], version: 1 } as unknown as Intervention;
const item = (action: string, more: Partial<OutboxItem> = {}): OutboxItem => ({ uuid: action, kind: 'action', title: '', fields: { ref: 'A', action }, createdAt: '2026-01-01T10:00:00Z', state: 'queued', attempts: 0, ...more });

describe('actions en attente', () => {
    it('montre tout de suite l\'effet des actions pas encore reçues', () => {
        expect(withPending(base, [item('accept'), item('start')], '')).toMatchObject({ status: 'in_progress', accepted: true });
    });
    it('laisse raison au serveur en cas de refus, de conflit ou de donnée plus récente', () => {
        const done = [item('repair', { state: 'refused' }), item('repair', { state: 'received', outcome: 'conflict', receivedAt: '2027' }), item('repair', { state: 'received', receivedAt: '2026-01-01T10:00:00Z' })];
        expect(withPending(base, done, '2026-01-01T10:00:01Z').status).toBe('assigned');
    });
    it('ne propose qu\'une action principale par état', () => {
        expect(mainAction(base)?.action).toBe('accept');
        expect(mainAction({ ...base, accepted: true })?.action).toBe('start');
        expect(mainAction({ ...base, status: 'in_progress' })?.action).toBe('repair');
        expect(mainAction({ ...base, status: 'repaired' })).toBeNull();
    });
});

it('lit une étiquette ou un code, et rien d\'autre', () => {
    expect(parseLabel('http://x.test/m/abcdefghijklmnopqrst')).toEqual({ token: 'abcdefghijklmnopqrst' });
    expect(parseLabel(' afa-9hg ')).toEqual({ code: 'AFA9HG' });
    expect(parseLabel('https://ailleurs.test/')).toBeNull();
});

it('écrit les chiffres en français et avoue le manque de données', () => {
    expect(percent(0.964)).toBe('96,4 %');
    expect([percent(null), hours(null)]).toEqual(['Pas assez de données', 'Pas assez de données']);
    expect([hours(23.7), hours(72), plural(1, 'panne'), plural(2, 'panne')]).toEqual(['23,7 h', '3 jours', '1 panne', '2 pannes']);
});
