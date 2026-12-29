import { Icon } from '@/field/icons';
import { LIVE_LABEL } from '@/shared/live';
import { Machine, STATUS_LABEL, type MachineStatus, type MachineType } from '@/shared/Machine';
import { ago, hours, percent, plural } from '@/shared/text';
import { Link, router } from '@inertiajs/react';
import type { AlertT, IncidentRow, Trends } from '../types';
import { TrendCharts } from '../ui/Chart';
import { AlertBox, Definition, Empty, IncidentList, useLiveReload } from '../ui/kit';
import { Shell } from '../ui/Shell';

type Props = {
    hospital: { id: number; name: string; city: string; commune: string | null; updated_at: string | null; stale: boolean }; manage: boolean;
    figures: { availability: { rate: number | null; machine_days: number }; recovery: { hours: number | null; count: number } }; definitions: Record<string, string>;
    machines: { id: number; name: string; type: MachineType; status: MachineStatus; service: string }[]; incidents: IncidentRow[];
    todo: { confirm: number; assign: number; verify: number; conflicts: number; maintenance: number }; alerts: AlertT[]; trends: Trends;
};

export default function Hospital({ hospital, manage, figures, definitions, machines, incidents, todo, alerts, trends }: Props) {
    const live = useLiveReload(['hospital', 'figures', 'machines', 'incidents', 'todo', 'alerts', 'trends', 'auth'], hospital.id);
    const down = machines.filter((m) => m.status === 'down').length;
    const tasks = [
        [todo.confirm, 'à confirmer', '/pannes?state=reported'], [todo.assign, 'à assigner', '/pannes'], [todo.verify, 'à vérifier avant remise en service', '/pannes?state=repaired'],
        [todo.conflicts, 'avec deux versions à départager', '/pannes'], [todo.maintenance, 'en retard de maintenance', '/maintenance'],
    ] as const;
    const busy = tasks.filter(([n]) => n > 0);
    return (
        <Shell title={hospital.name} actions={manage && <button type="button" className="btn btn-plain" onClick={() => router.post('/hopital/a-jour', {}, { preserveScroll: true })}><Icon name="check" size={20} />Tout est à jour</button>}>
            <p className={`-mt-4 mb-6 ${hospital.stale ? 'font-bold text-wait' : 'text-mute'}`}>{hospital.commune ? `${hospital.commune}, ${hospital.city}` : hospital.city} · {hospital.stale ? 'donnée ancienne, ' : 'mis à jour '}{ago(hospital.updated_at)} · {LIVE_LABEL[live ? 'live' : 'poll']}</p>

            {alerts.length > 0 && <section aria-label="Alertes" className="mb-8 space-y-3">{alerts.map((a) => <AlertBox key={a.id} alert={a} />)}</section>}

            <section aria-labelledby="ward" className="mb-8">
                <div className="flex flex-wrap items-end justify-between gap-2"><h2 id="ward" className="text-xl">{plural(machines.length - down, 'machine debout', 'machines debout')} sur {machines.length}</h2><Link href="/machines" className="link min-h-8 font-bold">Voir l'inventaire</Link></div>
                <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-x-2 gap-y-5">
                    {machines.map((m) => <li key={m.id}><Link href={`/machines/${m.id}`} className="group block text-center"><Machine type={m.type} status={m.status} size={76} ground className="mx-auto" /><span className="mt-1 block text-sm leading-tight font-bold group-hover:underline">{m.name}</span><span className={`block text-sm ${m.status === 'down' ? 'font-bold text-down' : m.status === 'degraded' ? 'font-bold text-wait' : 'text-mute'}`}>{STATUS_LABEL[m.status]}</span></Link></li>)}
                </ul>
            </section>

            <div className="grid gap-8 lg:grid-cols-[1fr_19rem]">
                <section aria-labelledby="open"><h2 id="open" className="mb-3 text-xl">Pannes ouvertes</h2><div className="panel overflow-hidden">{incidents.length ? <IncidentList rows={incidents} /> : <Empty title="Tout est debout">Aucune panne ouverte dans cet hôpital.</Empty>}</div></section>
                <aside className="space-y-8">
                    {manage && <section aria-labelledby="todo"><h2 id="todo" className="mb-3 text-xl">À faire</h2>{busy.length ? <ul className="space-y-1">{busy.map(([n, label, href]) => <li key={label}><Link href={href} className="flex min-h-12 items-center gap-3 rounded-lg px-2 hover:bg-line/50"><span className="w-8 text-right font-title text-2xl font-extrabold">{n}</span><span className="leading-tight underline decoration-edge underline-offset-4">{label}</span></Link></li>)}</ul> : <p className="text-mute">Rien n'attend votre décision.</p>}</section>}
                    <section aria-labelledby="fig"><h2 id="fig" className="mb-3 text-xl">Repères</h2>
                        <dl className="space-y-4">
                            <div><dt className="flex text-mute">Disponibilité, 30 jours<Definition label="Disponibilité" text={definitions.availability ?? ''} /></dt><dd className="font-title text-2xl font-bold">{percent(figures.availability.rate)}</dd></div>
                            <div><dt className="flex text-mute">Délai médian de remise en service<Definition label="Délai de remise en service" text={definitions.recovery ?? ''} /></dt><dd className="font-title text-2xl font-bold">{hours(figures.recovery.hours)}</dd><dd className="text-sm text-mute">{plural(figures.recovery.count, 'remise en service', 'remises en service')} en 90 jours</dd></div>
                        </dl>
                    </section>
                </aside>
            </div>
            <section aria-labelledby="tendances" className="mt-9"><h2 id="tendances" className="mb-3 text-xl">Avec le temps</h2><TrendCharts t={trends} /></section>
        </Shell>
    );
}
