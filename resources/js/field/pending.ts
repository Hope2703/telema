import type { OutboxItem } from './outbox';

export type FieldAction = 'accept' | 'start' | 'wait_part' | 'repair' | 'note' | 'part' | 'photo';
export type Intervention = {
    ref: string; machine_id: number; status: string; severity: 'down' | 'degraded'; symptom: string; mine: boolean; accepted: boolean; can_photo?: boolean; version: number; since: string; score: number; reason: string;
    comments: string[]; photos: string[]; reports: number; parts: { name: string; quantity: number }[]; alerts: { type: string; label: string; message: string; facts: Record<string, unknown> }[];
};

/** Montre tout de suite l'effet des actions pas encore reçues par le serveur. */
export function withPending(incident: Intervention, outbox: OutboxItem[], fetchedAt: string): Intervention {
    let next = incident;
    for (const item of outbox) {
        if (item.kind !== 'action' || item.fields.ref !== incident.ref) continue;
        // Déjà compris dans les données lues après sa réception, refusé, ou en conflit : le serveur a raison.
        if (item.state === 'refused' || item.outcome === 'conflict') continue;
        if (item.state === 'received' && (item.receivedAt ?? '') <= fetchedAt) continue;
        const a = item.fields.action as FieldAction;
        if (a === 'accept') next = { ...next, status: 'assigned', mine: true, accepted: true };
        if (a === 'start') next = { ...next, status: 'in_progress', accepted: true };
        if (a === 'wait_part') next = { ...next, status: 'waiting_part' };
        if (a === 'repair') next = { ...next, status: 'repaired', score: 0, reason: 'Réparée : le responsable doit vérifier' };
        if (a === 'part') next = { ...next, parts: [...next.parts, { name: item.fields.part_name ?? '', quantity: Number(item.fields.part_quantity ?? 1) }] };
    }
    return next;
}

/** L'action principale, unique, selon l'état. */
export function mainAction(i: Intervention): { action: FieldAction; label: string } | null {
    if ((i.status === 'confirmed' || i.status === 'reopened' || i.status === 'assigned') && !(i.mine && i.accepted && i.status === 'assigned')) return { action: 'accept', label: 'Accepter l\'intervention' };
    if (i.status === 'assigned') return { action: 'start', label: 'Démarrer' };
    if (i.status === 'in_progress') return { action: 'repair', label: 'Déclarer réparée' };
    if (i.status === 'waiting_part') return { action: 'start', label: 'Reprendre, la pièce est là' };
    return null;
}
