import { Icon } from '@/field/icons';
import { Machine } from '@/shared/Machine';
import { ago, dateTime, plural } from '@/shared/text';
import { Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import type { AlertT, IncidentRow, Line, Option } from '../types';
import { AlertBox, Check, Dialog, Input, Timeline, useLiveReload } from '../ui/kit';
import { Select } from '../ui/Select';
import { Shell } from '../ui/Shell';

type Props = {
    incident: IncidentRow & { rejected_reason: string | null; accepted: boolean; model: string; next: string[] };
    reports: { severity: string; symptom: string; comment: string | null; photo: string | null; at: string; received_at: string }[]; parts: { name: string; quantity: number }[]; journal: Line[]; alerts: AlertT[];
    conflicts: { id: number; by: string; submitted: string; current: string; note: string | null; at: string }[]; technicians: Option[]; checklist: Record<string, string>; shareUrl: string;
};
type Act = 'assigned' | 'verified' | 'rejected' | 'reopened' | 'note';

// L'action qui fait avancer la panne, une seule par état.
const MAIN: Record<string, [Act, string]> = { reported: ['assigned', 'Confirmer et assigner'], confirmed: ['assigned', 'Assigner un technicien'], reopened: ['assigned', 'Assigner un technicien'], repaired: ['verified', 'Vérifier la remise en service'] };

export default function Incident({ incident: i, reports, parts, journal, alerts, conflicts, technicians, checklist, shareUrl }: Props) {
    useLiveReload(['incident', 'reports', 'parts', 'journal', 'alerts', 'conflicts', 'technicians', 'auth']);
    const [act, setAct] = useState<Act | null>(null);
    const manage = i.next.length > 0;
    const main = manage ? MAIN[i.status] : undefined;
    const go = (data: Record<string, string | string[]>) => router.post(`/pannes/${i.ref}/etat`, data, { preserveScroll: true, onFinish: () => setAct(null) });
    const message = `${i.machine.name} (${i.machine.service}) ${i.severity === 'down' ? 'ne marche plus' : 'marche mal'} : ${i.symptom.toLowerCase()}. État : ${i.statusLabel}. Suivi ${i.ref} : ${shareUrl}`;
    return (
        <Shell title={`${i.machine.name}, panne ${i.ref}`} heading={i.machine.name}>
            <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
                <div className="min-w-0 space-y-7">
                    <section className="flex flex-wrap items-center gap-6">
                        <Machine type={i.machine.type} status={i.machine.status} size={150} ground title={i.machine.name} />
                        <div className="min-w-0 flex-1 basis-60">
                            <p className="font-title text-2xl font-bold">{i.statusLabel}</p>
                            <p>{i.severity === 'down' ? 'Ne marche plus' : 'Marche mal'}, {i.symptom.toLowerCase()}</p>
                            <p className="text-mute">{i.hospital}, {i.machine.service} · {i.model}</p>
                            <p className="text-mute">Signalée {ago(i.since)} · suivi {i.ref}{i.assignee && ` · ${i.assignee}${i.status === 'assigned' ? (i.accepted ? ', a accepté' : ', pas encore accepté') : ''}`}</p>
                            {i.rejected_reason && <p className="mt-1"><strong>Motif du rejet :</strong> {i.rejected_reason}</p>}
                        </div>
                    </section>

                    {conflicts.map((c) => (
                        <section key={c.id} className="rounded-xl border-2 border-wait bg-wait-wash p-4">
                            <h2 className="text-xl">Deux versions à départager</h2>
                            <p className="mt-1">{c.by} a agi sans réseau le {dateTime(c.at)}. Entre-temps, la panne avait changé.</p>
                            <dl className="mt-3 grid gap-3 sm:grid-cols-2"><div className="rounded-lg bg-panel p-3"><dt className="text-sm text-mute">Version du terrain, {c.by}</dt><dd className="font-bold">{c.submitted}</dd>{c.note && <dd>{c.note}</dd>}</div><div className="rounded-lg bg-panel p-3"><dt className="text-sm text-mute">Version du serveur</dt><dd className="font-bold">{c.current}</dd></div></dl>
                            {manage && <div className="mt-3 flex flex-wrap gap-2"><button className="btn btn-plain" onClick={() => router.post(`/conflits/${c.id}`, { keep: 'field' }, { preserveScroll: true })}>Garder le terrain</button><button className="btn btn-plain" onClick={() => router.post(`/conflits/${c.id}`, { keep: 'server' }, { preserveScroll: true })}>Garder le serveur</button></div>}
                        </section>
                    ))}

                    {(main || manage) && <section aria-label="Actions" className="flex flex-wrap items-center gap-2">
                        {main && <button className="btn btn-main" onClick={() => setAct(main[0])}>{main[1]}</button>}
                        {i.status === 'reported' && <button className="btn btn-plain" onClick={() => go({ to: 'confirmed' })}>Confirmer seulement</button>}
                        {!main && i.next.includes('assigned') && <button className="btn btn-plain" onClick={() => setAct('assigned')}>Changer de technicien</button>}
                        {i.next.includes('reopened') && <button className="btn btn-plain" onClick={() => setAct('reopened')}>{i.status === 'repaired' ? 'Encore en panne' : 'Rouvrir la panne'}</button>}
                        {i.next.includes('rejected') && <button className="btn btn-plain" onClick={() => setAct('rejected')}>Rejeter</button>}
                        <button className="btn btn-quiet" onClick={() => setAct('note')}>Ajouter une note</button>
                    </section>}
                    <a className="btn btn-plain" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer"><Icon name="phone" size={20} />Prévenir par WhatsApp</a>

                    {alerts.length > 0 && <section aria-label="Alertes" className="space-y-3">{alerts.map((a) => <AlertBox key={a.id} alert={a} link={false} />)}</section>}

                    <section><h2 className="mb-3 text-xl">{plural(reports.length, 'signalement')}</h2>
                        <ul className="panel divide-y divide-line">{reports.map((r, n) => (
                            <li key={n} className="p-4"><p><strong>{r.severity}, {r.symptom.toLowerCase()}</strong> <span className="text-mute">· {dateTime(r.at)}</span></p>{r.comment && <p className="mt-1">{r.comment}</p>}
                                {new Date(r.received_at).getTime() - new Date(r.at).getTime() > 120_000 && <p className="mt-1 text-sm text-mute">Fait sans réseau, reçu {ago(r.received_at)}</p>}
                                {r.photo && <a href={`/photos/${r.photo}`} target="_blank" rel="noreferrer"><img src={`/photos/${r.photo}`} alt="Photo jointe au signalement" className="mt-2 max-h-56 rounded-lg" loading="lazy" /></a>}</li>
                        ))}</ul>
                    </section>
                    {parts.length > 0 && <section><h2 className="mb-2 text-xl">Pièces utilisées</h2><ul>{parts.map((p, n) => <li key={n}>{p.quantity} × {p.name}</li>)}</ul></section>}
                </div>
                <aside><h2 className="mb-4 text-xl">Journal</h2><Timeline lines={journal} /><Link href={`/machines/${i.machine.id}`} className="link inline-flex min-h-11 items-center font-bold">Passeport de la machine</Link></aside>
            </div>

            <Dialog open={act === 'assigned'} onClose={() => setAct(null)} title="Choisir un technicien"><Assign technicians={technicians} onSend={(technician_id) => go({ to: 'assigned', technician_id })} /></Dialog>
            <Dialog open={act === 'verified'} onClose={() => setAct(null)} title="Remettre en service"><Verify items={checklist} onSend={(list) => go({ to: 'verified', checklist: list })} /></Dialog>
            <Dialog open={act === 'rejected'} onClose={() => setAct(null)} title="Rejeter le signalement"><Reason label="Motif" hint="Par exemple : machine débranchée, aucune panne trouvée." button="Rejeter" required onSend={(reason) => go({ to: 'rejected', reason })} /></Dialog>
            <Dialog open={act === 'reopened'} onClose={() => setAct(null)} title="Rouvrir la panne"><Reason label="Que se passe-t-il ?" button="Rouvrir" onSend={(reason) => go({ to: 'reopened', reason })} /></Dialog>
            <Dialog open={act === 'note'} onClose={() => setAct(null)} title="Ajouter une note"><Reason label="Note" hint="N'écrivez aucun nom de patient." button="Ajouter" required onSend={(note) => router.post(`/pannes/${i.ref}/notes`, { note }, { preserveScroll: true, onFinish: () => setAct(null) })} /></Dialog>
        </Shell>
    );
}

function Assign({ technicians, onSend }: { technicians: Option[]; onSend: (id: string) => void }) {
    const [id, setId] = useState(technicians[0]?.value ?? '');
    if (!technicians.length) return <p>Aucun technicien actif dans cet hôpital. L'agence nationale peut créer un compte.</p>;
    return <form onSubmit={(e) => { e.preventDefault(); onSend(id); }}><Select label="Technicien" value={id} onChange={setId} options={technicians} /><button className="btn btn-main mt-5 w-full">Assigner</button></form>;
}

function Verify({ items, onSend }: { items: Record<string, string>; onSend: (list: string[]) => void }) {
    const [done, setDone] = useState<string[]>([]);
    const keys = Object.keys(items);
    return (
        <form onSubmit={(e) => { e.preventDefault(); onSend(done); }}>
            <p className="mb-2 text-mute">La machine se relèvera quand tout sera coché.</p>
            {keys.map((k) => <Check key={k} label={items[k]} checked={done.includes(k)} onChange={(on) => setDone(on ? [...done, k] : done.filter((d) => d !== k))} />)}
            <button className="btn btn-main mt-4 w-full" disabled={done.length < keys.length}>Remettre en service</button>
        </form>
    );
}

function Reason({ label, hint, button, required, onSend }: { label: string; hint?: string; button: string; required?: boolean; onSend: (text: string) => void }) {
    const f = useForm({ text: '' });
    return <form onSubmit={(e) => { e.preventDefault(); onSend(f.data.text); }}><Input label={label} hint={hint} required={required} maxLength={250} value={f.data.text} onChange={(e) => f.setData('text', e.target.value)} /><button className="btn btn-main mt-5 w-full">{button}</button></form>;
}
