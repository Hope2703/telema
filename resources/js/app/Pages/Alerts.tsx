import { Link } from '@inertiajs/react';
import type { AlertT } from '../types';
import { AlertBox, Empty, useLiveReload, usePageProps } from '../ui/kit';
import { Shell } from '../ui/Shell';

export default function Alerts({ alerts, show, settings: s }: { alerts: AlertT[]; show: 'active' | 'past'; settings: Record<string, number> }) {
    const { auth } = usePageProps();
    useLiveReload(['alerts', 'auth']);
    const tab = (key: string, href: string, label: string) => <Link href={href} aria-current={show === key ? 'page' : undefined} className={`flex min-h-11 items-center border-b-3 px-1 font-bold ${show === key ? 'border-up' : 'border-transparent text-mute hover:text-ink'}`}>{label}</Link>;
    return (
        <Shell title="Alertes">
            <nav aria-label="Alertes" className="mb-5 flex gap-6 border-b border-line">{tab('active', '/alertes', 'En cours')}{tab('past', '/alertes?voir=passees', 'Éteintes')}</nav>
            <div className="grid gap-10 lg:grid-cols-[1fr_20rem]">
                <div className="space-y-3">{alerts.length ? alerts.map((a) => <AlertBox key={a.id} alert={a} showHospital={auth?.role !== 'manager'} />) : <Empty title={show === 'active' ? 'Aucune alerte en cours' : 'Aucune alerte éteinte'} />}</div>
                <aside><h2 className="mb-3 text-xl">Les règles</h2>
                    <dl className="space-y-3 text-[0.95rem]">
                        <div><dt className="font-bold">Dernière debout</dt><dd>Une panne met à zéro un type vital dans l'hôpital.</dd></div>
                        <div><dt className="font-bold">Sans réponse</dt><dd>Panne vitale restée « signalée » {s.escalation_manager_minutes} minutes : le responsable. {s.escalation_agency_minutes} minutes : l'agence.</dd></div>
                        <div><dt className="font-bold">Panne à répétition</dt><dd>{s.recurrence_count} pannes en {s.recurrence_days} jours.</dd></div>
                        <div><dt className="font-bold">Pièce jumelle</dt><dd>Une machine du même modèle est réformée.</dd></div>
                    </dl>
                    <p className="mt-4 text-[0.95rem] text-mute">Aucune intelligence artificielle : chaque alerte montre ses chiffres.</p>
                </aside>
            </div>
        </Shell>
    );
}
