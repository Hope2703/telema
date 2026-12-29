import { Machine as Figure, StatusTag, STATUS_LABEL } from '@/shared/Machine';
import { date, percent, plural } from '@/shared/text';
import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import type { IncidentRow, Line } from '../types';
import { Lifeline } from '../ui/Chart';
import { Dialog, IncidentList, Input, Timeline, useLiveReload } from '../ui/kit';
import { Shell } from '../ui/Shell';
import type { Row } from './Machines';

type Props = {
    machine: Row & { commissioned_on: string | null; retired_at: string | null; retired_reason: string | null; every: number | null; next_maintenance: string | null; vital: boolean };
    reportUrl: string | null; canManage: boolean; open: IncidentRow | null; availability: { rate: number | null; machine_days: number }; incidents: number; life: Line[]; lifeline: Parameters<typeof Lifeline>[0]['line'];
};

export default function Machine({ machine: m, reportUrl, canManage, open, availability, incidents, life, lifeline }: Props) {
    useLiveReload(['machine', 'open', 'life', 'availability', 'incidents', 'lifeline', 'auth']);
    const [retire, setRetire] = useState(false);
    const [reason, setReason] = useState('');
    const retired = m.status === 'retired';
    const facts = [
        ['Modèle', m.model], ['Numéro de série', m.serial ?? 'Non renseigné'], ['Code court', m.code], ['Mise en service', m.commissioned_on ? date(m.commissioned_on) : 'Non renseignée'],
        ['Disponibilité, 6 mois', percent(availability.rate)], ['Pannes enregistrées', String(incidents)],
        ['Prochaine maintenance', m.next_maintenance ? `${date(m.next_maintenance)}${m.every ? `, tous les ${m.every} jours` : ''}` : 'Aucune prévue'],
    ];
    return (
        <Shell title={m.name} actions={canManage && !retired && <><Link href={`/machines/${m.id}/modifier`} className="btn btn-plain">Modifier</Link><a href={`/etiquettes/pdf?ids[]=${m.id}`} target="_blank" rel="noreferrer" className="btn btn-plain">Étiquette</a></>}>
            <div className="grid gap-10 lg:grid-cols-[21rem_1fr]">
                <div>
                    <Figure type={m.type} status={m.status} size={210} ground title={`${m.name} : ${STATUS_LABEL[m.status]}`} />
                    <div className="mt-4 flex flex-wrap gap-2"><StatusTag status={m.status} type={m.type} />{m.watch && <span className="rounded-md bg-wait-wash px-2 py-0.5 text-sm font-bold text-wait">À surveiller</span>}{m.vital && <span className="rounded-md bg-down-wash px-2 py-0.5 text-sm font-bold text-down">Type vital</span>}</div>
                    <p className="mt-3">{m.service}<br /><span className="text-mute">{m.hospital}</span></p>
                    {m.retired_at && <p className="mt-3"><strong>Réformée le {date(m.retired_at)}.</strong> {m.retired_reason}</p>}
                    <dl className="mt-5 divide-y divide-line border-y border-line">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-mute">{k}</dt><dd className="text-right font-bold">{v}</dd></div>)}</dl>
                    <div className="mt-4 flex flex-wrap gap-x-3">
                        {reportUrl && !retired && <a href={reportUrl} target="_blank" rel="noreferrer" className="btn btn-quiet">Ouvrir la page de signalement</a>}
                        <a href={`/machines/${m.id}/fhir`} className="btn btn-quiet">Exporter en FHIR R4</a>
                        {canManage && !retired && <button className="btn btn-quiet" onClick={() => setRetire(true)}>Réformer</button>}
                    </div>
                </div>
                <div className="min-w-0">
                    {open && <section className="mb-8"><h2 className="mb-3 text-xl">Panne en cours</h2><div className="panel overflow-hidden"><IncidentList rows={[open]} /></div></section>}
                    <div className="mb-8"><Lifeline line={lifeline} /></div>
                    <h2 className="mb-1 text-xl">Passeport</h2><p className="mb-5 text-mute">Toute sa vie, {plural(life.length, 'ligne')}. Le journal ne peut pas être modifié.</p>
                    <Timeline lines={life} />
                </div>
            </div>
            <Dialog open={retire} onClose={() => setRetire(false)} title="Réformer cette machine ?">
                <form onSubmit={(e) => { e.preventDefault(); router.post(`/machines/${m.id}/reforme`, { reason }, { onFinish: () => setRetire(false) }); }}>
                    <p className="mb-4">Elle sort de l'inventaire actif et de la disponibilité. Ses pièces pourront être proposées à une machine du même modèle. Ce choix est définitif.</p>
                    <Input label="Motif" required maxLength={250} value={reason} onChange={(e) => setReason(e.target.value)} />
                    <button className="btn btn-danger mt-5 w-full">Réformer</button>
                </form>
            </Dialog>
        </Shell>
    );
}
