import { hours, percent } from '@/shared/text';
import type { Option } from '../types';
import { FlowChart } from '../ui/Chart';
import { applyFilters, Definition, Recovery } from '../ui/kit';
import { Select } from '../ui/Select';
import { Shell } from '../ui/Shell';

type Report = { scope: string; incidents: number; closed: number; recovery: { hours: number | null; count: number }; hospitals: { id: number; name: string; city: string; machines: number; incidents: number; vital: number; availability: number | null; recovery: number | null }[]; types: Record<string, number>; definitions: Record<string, string> };

const monthName = (m: string, month: 'short' | 'long') => new Date(`${m}-15T12:00:00`).toLocaleDateString('fr', { month, ...(month === 'long' && { year: 'numeric' }) });

export default function Reports({ month, months, report: r, history }: { month: string; months: Option[]; report: Report; history: { month: string; opened: number; closed: number }[] }) {
    const types = Object.entries(r.types);
    const max = Math.max(1, ...types.map(([, n]) => n));
    return (
        <Shell title="Rapport mensuel" actions={<><a className="btn btn-plain" href={`/rapports/csv?mois=${month}`}>Export CSV</a><a className="btn btn-main" href={`/rapports/pdf?mois=${month}`} target="_blank" rel="noreferrer">Ouvrir le PDF</a></>}>
            <Select className="mb-7 max-w-xs" label="Mois" value={month} options={months} onChange={(mois) => applyFilters({ mois })} />
            <dl className="panel mb-9 grid divide-line max-sm:divide-y sm:grid-cols-3 sm:divide-x">
                {([['Pannes signalées', r.incidents, null], ['Remises en service', r.closed, null], ['Délai médian de remise en service', <Recovery key="r" value={r.recovery.hours} />, r.definitions.recovery]] as const).map(([k, v, d]) => <div key={k} className="flex flex-col-reverse justify-end gap-1 p-4"><dt className="flex text-mute">{k}{d && <Definition label={k} text={d} />}</dt><dd className="font-title text-4xl leading-none font-extrabold">{v}</dd></div>)}
            </dl>
            <div className="panel mb-9 p-4 sm:p-6"><FlowChart className="h-56" title="Six mois" note={`Pannes et remises en service, jusqu'à ${monthName(month, 'long')}.`} data={history.map((h) => ({ key: h.month, tick: monthName(h.month, 'short'), full: monthName(h.month, 'long'), opened: h.opened, closed: h.closed }))} /></div>
            <div className="grid gap-10 lg:grid-cols-[1.7fr_1fr]">
                <section><h2 className="mb-3 flex text-xl">Par hôpital<Definition label="Disponibilité" text={r.definitions.availability ?? ''} /></h2>
                    <ul className="panel divide-y divide-line">{r.hospitals.map((h) => (
                        <li key={h.id} className="grid gap-x-4 gap-y-2 p-4 sm:grid-cols-[1.3fr_2fr]"><div className="leading-tight"><strong>{h.name}</strong><br /><span className="text-sm text-mute">{h.city}, {h.machines} machines</span></div>
                            <dl className="grid grid-cols-3 gap-3 text-[0.95rem] leading-tight">{[['Pannes', `${h.incidents}${h.vital ? ` dont ${h.vital} ${h.vital > 1 ? 'vitales' : 'vitale'}` : ''}`], ['Disponibilité', percent(h.availability)], ['Délai médian', hours(h.recovery)]].map(([k, v]) => <div key={k}><dt className="text-sm text-mute">{k}</dt><dd className="font-bold">{v}</dd></div>)}</dl></li>
                    ))}</ul>
                </section>
                <section><h2 className="mb-3 text-xl">Pannes par type</h2>
                    {types.length ? <ul className="space-y-3">{types.map(([t, n]) => <li key={t}><div className="flex justify-between"><span>{t}</span><strong>{n}</strong></div><div className="mt-1 h-2.5 rounded-r-full bg-up" style={{ width: `${(n / max) * 100}%` }} aria-hidden="true" /></li>)}</ul> : <p className="text-mute">Aucune panne ce mois-ci.</p>}
                </section>
            </div>
        </Shell>
    );
}
