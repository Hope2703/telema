import { Machine, type MachineStatus, type MachineType } from '@/shared/Machine';
import { date, plural } from '@/shared/text';
import { Link, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { Dialog, Empty, Input } from '../ui/kit';
import { Shell } from '../ui/Shell';

type M = { id: number; name: string; type: MachineType; status: MachineStatus; service: string; hospital: string; every: number | null; next: string; days: number };

export default function Maintenance({ machines, canManage }: { machines: M[]; canManage: boolean }) {
    const [done, setDone] = useState<M | null>(null);
    const groups: [string, M[]][] = [['En retard', machines.filter((m) => m.days < 0)], ['Dans les 7 jours', machines.filter((m) => m.days >= 0 && m.days <= 7)], ['Plus tard', machines.filter((m) => m.days > 7)]];
    return (
        <Shell title="Maintenance préventive">
            {!machines.length && <Empty title="Aucune maintenance prévue">Donnez une fréquence aux machines dans leur fiche.</Empty>}
            <div className="space-y-8">{groups.filter(([, l]) => l.length).map(([title, list], g) => (
                <section key={title}><h2 className={`mb-3 text-xl ${g === 0 ? 'text-down' : ''}`}>{title} <span className="font-normal text-mute">({list.length})</span></h2>
                    <ul className="panel divide-y divide-line">{list.map((m) => (
                        <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
                            <Machine type={m.type} status={m.status} size={48} ground />
                            <div className="min-w-0 flex-1 basis-40"><Link href={`/machines/${m.id}`} className="font-bold hover:underline">{m.name}</Link><p className="text-[0.95rem] text-mute">{!canManage && `${m.hospital}, `}{m.service}{m.every && ` · tous les ${m.every} jours`}</p></div>
                            <p className="max-sm:basis-full max-sm:pl-16 sm:text-right"><strong>{date(m.next)}</strong><br className="max-sm:hidden" /><span className={`text-sm max-sm:ml-2 ${m.days < 0 ? 'font-bold text-down' : 'text-mute'}`}>{m.days < 0 ? `${plural(-m.days, 'jour')} de retard` : m.days === 0 ? 'aujourd\'hui' : `dans ${plural(m.days, 'jour')}`}</span></p>
                            {canManage && <button className="btn btn-plain" onClick={() => setDone(m)} aria-label={`Marquer comme faite : ${m.name}`}>Faite</button>}
                        </li>
                    ))}</ul>
                </section>
            ))}</div>
            <Dialog open={!!done} onClose={() => setDone(null)} title={`Maintenance de ${done?.name ?? ''}`}>{done && <Done id={done.id} close={() => setDone(null)} />}</Dialog>
        </Shell>
    );
}

function Done({ id, close }: { id: number; close: () => void }) {
    const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const f = useForm({ done_on: today, note: '' });
    return <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); f.post(`/machines/${id}/maintenance`, { preserveScroll: true, onSuccess: close }); }}><Input label="Faite le" type="date" required max={today} value={f.data.done_on} onChange={(e) => f.setData('done_on', e.target.value)} error={f.errors.done_on} /><Input label="Note" maxLength={500} value={f.data.note} onChange={(e) => f.setData('note', e.target.value)} error={f.errors.note} /><button className="btn btn-main w-full" disabled={f.processing}>Enregistrer</button></form>;
}
