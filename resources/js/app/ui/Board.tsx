import { Machine, STATUS_LABEL } from '@/shared/Machine';
import { ago, percent, plural } from '@/shared/text';
import { Link } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import type { AlertT, HospitalPoint, Sister, Snapshot } from '../types';
import { Count, Definition, Recovery, Sisters, Why } from './kit';

export function Figures({ s, definitions, big }: { s: Snapshot; definitions: Record<string, string>; big?: boolean }) {
    const items = [
        ['standing', 'Machines debout', <Count key="a" value={s.figures.standing} />, 'text-up'],
        ['down', 'En panne', <Count key="b" value={s.figures.down} />, s.figures.down ? 'text-down' : ''],
        ['vital_open', 'Pannes vitales ouvertes', <Count key="c" value={s.figures.vital} />, s.figures.vital ? 'text-down' : ''],
        ['recovery', 'Délai médian de remise en service', <Recovery key="d" value={s.figures.recovery_hours} />, ''],
    ] as const;
    return (
        <dl className="panel grid grid-cols-2 divide-line max-lg:gap-y-px lg:grid-cols-4 lg:divide-x">
            {items.map(([key, label, value, tone]) => (
                <div key={key} className="flex flex-col-reverse justify-end gap-1 p-4 max-lg:[&:nth-child(n+3)]:border-t max-lg:[&:nth-child(odd)]:border-r" style={{ borderColor: 'var(--line)' }}>
                    <dt className="flex items-start text-[0.95rem] leading-tight text-mute"><span>{label}</span><Definition label={label} text={definitions[key] ?? ''} /></dt>
                    <dd className={`font-title font-extrabold tracking-tight ${big ? 'text-[clamp(2.4rem,4vw,4rem)]' : 'text-[clamp(1.9rem,1.4rem+1.6vw,2.75rem)]'} leading-none ${tone}`}>{value}</dd>
                </div>
            ))}
        </dl>
    );
}

export function MaxAlert({ alert, onShow }: { alert: AlertT; onShow?: () => void }) {
    return (
        <div role="alert" className="enter rounded-xl border-2 border-down bg-down-wash p-4">
            <div className="flex items-center gap-3">
                {alert.machine && <Machine type={alert.machine.type} status="down" size={64} ground />}
                <h2 className="text-xl text-down">{alert.message}</h2>
            </div>
            <div className="min-w-0">
                <p className="mt-1 text-[0.95rem]">{alert.hospital.name}, {alert.machine?.name} · {ago(alert.at)}</p>
                {alert.type === 'last_standing' && <Sisters list={((alert.facts.sisters ?? []) as Sister[]).slice(0, 2)} />}
                <Why alert={alert} />
                {onShow && <button type="button" className="btn btn-plain mt-1" onClick={onShow}>Voir sur la carte</button>}
            </div>
        </div>
    );
}

export function HospitalList({ hospitals, selected, onSelect }: { hospitals: HospitalPoint[]; selected: number | null; onSelect: (id: number | null) => void }) {
    const rank = (h: HospitalPoint) => (h.vital ? 0 : h.down ? 1 : h.stale ? 2 : 3);
    const rows = [...hospitals].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
    return (
        <ul className="divide-y divide-line">
            {rows.map((h) => {
                const on = h.id === selected;
                return (
                    <li key={h.id}>
                        <button type="button" aria-expanded={on} onClick={() => onSelect(on ? null : h.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-ground">
                            <span className="min-w-0 flex-1"><span className="block leading-tight font-bold">{h.name}</span><span className="text-sm text-mute">{h.commune ? `${h.commune}, ${h.city}` : h.city} · {h.stale ? <strong>donnée ancienne, {ago(h.updated_at)}</strong> : `mis à jour ${ago(h.updated_at)}`}</span></span>
                            <span className={`text-right text-sm font-bold ${h.stale ? 'text-mute' : h.down ? 'text-down' : 'text-up'}`}>{h.down ? `${h.down} en panne` : `${h.standing} debout`}</span>
                        </button>
                        {on && <HospitalDetail h={h} />}
                    </li>
                );
            })}
        </ul>
    );
}

function HospitalDetail({ h }: { h: HospitalPoint }) {
    return (
        <div className="enter px-4 pb-4">
            <dl className="grid grid-cols-2 gap-2 text-sm"><div><dt className="text-mute">Disponibilité, 30 jours</dt><dd className="text-base font-bold">{percent(h.availability)}</dd></div><div><dt className="text-mute">Pannes ouvertes</dt><dd className="text-base font-bold">{h.open}</dd></div></dl>
            <ul className="mt-3 flex flex-wrap gap-x-1 gap-y-2">{h.machines.map((m) => <li key={m.id} title={`${m.name} : ${STATUS_LABEL[m.status]}`}><Machine type={m.type} status={m.status} stale={h.stale} size={42} ground title={`${m.name} : ${STATUS_LABEL[m.status]}`} /></li>)}</ul>
            <Link href={`/hopitaux/${h.id}`} className="link mt-2 inline-flex min-h-11 items-center font-bold">Ouvrir la fiche de l'hôpital</Link>
        </div>
    );
}

export function Feed({ s, limit = 8 }: { s: Snapshot; limit?: number }) {
    // Les nouvelles lignes glissent en haut ; les anciennes ne bougent pas au premier affichage.
    const known = useRef<Set<number> | null>(null);
    const fresh = known.current ? s.feed.filter((f) => !known.current!.has(f.id)).map((f) => f.id) : [];
    useEffect(() => { known.current = new Set(s.feed.map((f) => f.id)); }, [s.feed]);
    return (
        <ol aria-live="polite" className="divide-y divide-line">
            {s.feed.slice(0, limit).map((f) => (
                <li key={f.id} className={`px-4 py-2.5 ${fresh.includes(f.id) ? 'enter' : ''}`}>
                    <p className={`leading-snug font-bold ${f.type === 'reported' || f.type === 'worsened' ? 'text-down' : f.to === 'verified' ? 'text-up' : ''}`}>{f.text}</p>
                    <p className="text-sm text-mute">{f.machine ? `${f.machine}, ` : ''}{f.hospital.replace('Hôpital Démo ', 'H. D. ')} · {ago(f.at)}</p>
                </li>
            ))}
            {!s.feed.length && <li className="px-4 py-6 text-mute">Aucun événement avec ces filtres.</li>}
        </ol>
    );
}

export function useTick(ms = 30_000) {
    const [, set] = useState(0);
    useEffect(() => { const t = setInterval(() => set((n) => n + 1), ms); return () => clearInterval(t); }, [ms]);
}

export const summary = (n: number) => plural(n, 'hôpital', 'hôpitaux');
