import { STATUS_LABEL, type MachineStatus } from '@/shared/Machine';
import { date, plural } from '@/shared/text';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Trends } from '../types';

/** Taille réelle du cadre, et vrai dès qu'il est entré à l'écran : c'est là que le dessin s'anime, une fois. */
function useFrame() {
    const ref = useRef<HTMLDivElement>(null);
    const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
    const [seen, setSeen] = useState(false);
    useEffect(() => {
        const el = ref.current!;
        const size = new ResizeObserver(([e]) => setSize({ width: Math.round(e!.contentRect.width), height: Math.round(e!.contentRect.height) }));
        const view = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { setSeen(true); view.disconnect(); } }, { threshold: 0.25 });
        size.observe(el);
        view.observe(el);
        return () => { size.disconnect(); view.disconnect(); };
    }, []);
    return { ref, width, height, seen };
}

type Table = { head: string[]; rows: (string | number)[][] };

/** Titre, dessin, puis les mêmes chiffres en tableau : rien ne se lit seulement à la couleur ou à la souris. */
export function ChartBlock({ title, note, table, legend, children }: { title: string; note: string; table: Table; legend?: [string, string][]; children: ReactNode }) {
    return (
        <figure className="flex min-w-0 flex-col">
            <figcaption><h3 className="text-lg">{title}</h3><p className="mt-0.5 text-[0.95rem] text-mute">{note}</p></figcaption>
            {legend && <ul className="mt-2 flex flex-wrap gap-x-5 text-[0.95rem]">{legend.map(([name, color]) => <li key={name} className="flex items-center gap-2"><span className="h-3 w-3 rounded-[3px]" style={{ background: color }} />{name}</li>)}</ul>}
            <div className="mt-3">{children}</div>
            <details className="mt-1"><summary className="inline-flex min-h-10 items-center text-[0.95rem] text-mute underline decoration-edge underline-offset-4">Voir les chiffres<span className="sr-only"> : {title}</span></summary>
                <div className="max-h-64 overflow-auto" tabIndex={0} role="region" aria-label={`Chiffres : ${title}`}><table className="w-full text-left text-[0.95rem] tabular-nums"><thead><tr>{table.head.map((h, i) => <th key={h} scope="col" className={`sticky top-0 border-b border-line bg-panel py-1.5 pr-3 ${i ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
                    <tbody>{table.rows.map((r) => <tr key={r[0]}>{r.map((c, i) => i ? <td key={i} className="border-b border-line py-1.5 pr-3 text-right">{c}</td> : <th key={i} scope="row" className="border-b border-line py-1.5 pr-3 font-normal">{c}</th>)}</tr>)}</tbody></table></div>
            </details>
        </figure>
    );
}

function Tip({ x, width, children }: { x: number; width: number; children: ReactNode }) {
    return <div className="pointer-events-none absolute top-0 z-10 rounded-lg border border-edge bg-panel px-2.5 py-1.5 text-sm leading-snug whitespace-nowrap" style={{ left: Math.max(0, Math.min(x, width)), transform: `translateX(${x > width * 0.6 ? 'calc(-100% - 10px)' : '10px'})` }}>{children}</div>;
}

const LEFT = 48;
const short = new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'short' });
const dayShort = (d: string) => short.format(new Date(`${d}T12:00:00`));

/** Part des machines debout, jour après jour. Une ligne n'a pas à partir de zéro : l'échelle est écrite. */
export function StandingChart({ days }: { days: Trends['days'] }) {
    const { ref, width, height, seen } = useFrame();
    const [at, setAt] = useState<number | null>(null);
    const points = days.filter((d) => d.total > 0).map((d) => ({ ...d, rate: (d.standing / d.total) * 100 }));
    const last = points.at(-1);
    if (!last) return <p className="text-mute">Aucune machine à suivre pour l'instant.</p>;
    const low = Math.min(...points.map((p) => p.rate));
    const step = low >= 80 ? 5 : low >= 60 ? 10 : 25;
    const floor = Math.max(0, Math.floor((low - 1) / step) * step);
    const [top, bottom, right] = [10, height - 26, width - 12];
    const x = (i: number) => LEFT + (points.length === 1 ? 1 : i / (points.length - 1)) * (right - LEFT);
    const y = (v: number) => bottom - ((v - floor) / (100 - floor)) * (bottom - top);
    const ticks = Array.from({ length: Math.round((100 - floor) / step) + 1 }, (_, i) => floor + i * step);
    const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.rate).toFixed(1)}`).join('');
    const p = at === null ? null : points[at]!;
    const pct = (v: number) => `${Math.round(v)} %`;
    return (
        <ChartBlock title={`Machines debout, ${plural(points.length, 'jour')}`} note={`Aujourd'hui : ${last.standing} sur ${last.total}, soit ${pct(last.rate)}.`}
            table={{ head: ['Jour', 'Debout', 'Total', 'Part'], rows: [...points].reverse().map((d) => [date(d.date), d.standing, d.total, pct(d.rate)]) }}>
            <div ref={ref} className="relative h-48 xl:h-[19.75rem]">
                {width > 0 && <svg width={width} height={height} className="absolute touch-pan-y" role="img" aria-label={`Part des machines debout, de ${pct(points[0]!.rate)} à ${pct(last.rate)} en ${points.length} jours`}
                    onPointerMove={(e) => { const box = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(points.length - 1, Math.round(((e.clientX - box.left - LEFT) / (right - LEFT)) * (points.length - 1))))); }} onPointerLeave={() => setAt(null)}>
                    {ticks.map((t) => <g key={t}><line x1={LEFT} x2={right} y1={y(t)} y2={y(t)} stroke="var(--line)" /><text x={LEFT - 8} y={y(t) + 4} textAnchor="end" className="fill-mute text-[12px] tabular-nums">{t} %</text></g>)}
                    <text x={LEFT} y={height - 6} className="fill-mute text-[12px]">{dayShort(points[0]!.date)}</text><text x={right} y={height - 6} textAnchor="end" className="fill-mute text-[12px]">Aujourd'hui</text>
                    <path d={path} fill="none" stroke="var(--up)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" pathLength={1} className={`draw ${seen ? 'on' : ''}`} />
                    {p && <line x1={x(at!)} x2={x(at!)} y1={top} y2={bottom} stroke="var(--edge)" />}
                    <circle cx={x(at ?? points.length - 1)} cy={y((p ?? last).rate)} r="5" fill="var(--up)" stroke="var(--panel)" strokeWidth="2" className={`fade ${seen ? 'on' : ''}`} />
                </svg>}
                {p && <Tip x={x(at!)} width={width}><strong>{pct(p.rate)}</strong> debout, {p.standing} sur {p.total}<br /><span className="text-mute">{date(p.date)}</span></Tip>}
            </div>
        </ChartBlock>
    );
}

type Pair = { key: string; tick: string; full: string; opened: number; closed: number };

/** Ce qui tombe, ce qui se relève. Quand la seconde barre reste sous la première, le retard s'accumule. */
export function FlowChart({ data, title = 'Pannes et remises en service', note, className = 'h-48 xl:h-72' }: { data: Pair[]; title?: string; note: string; className?: string }) {
    const { ref, width, height, seen } = useFrame();
    const [at, setAt] = useState<number | null>(null);
    const max = Math.max(4, ...data.flatMap((d) => [d.opened, d.closed]));
    const step = Math.max(1, Math.ceil(max / 4));
    const roof = Math.ceil(max / step) * step;
    const [top, bottom, left] = [10, height - 26, 28];
    const band = (width - left) / data.length;
    const bar = Math.max(3, Math.min(20, band * 0.36));
    const y = (v: number) => bottom - (v / roof) * (bottom - top);
    // Autant d'étiquettes que la place le permet, sans jamais se toucher.
    const every = Math.max(1, Math.ceil(58 / Math.max(1, band)));
    const p = at === null ? null : data[at]!;
    const column = (x: number, v: number, color: string, i: number) => v > 0 && <path d={`M${x} ${bottom}V${y(v) + 4}q0 -4 4 -4h${Math.max(0, bar - 8)}q4 0 4 4V${bottom}Z`} fill={color} className={`grow ${seen ? 'on' : ''}`} style={{ transformOrigin: `0 ${bottom}px`, transitionDelay: `${i * 25}ms` }} />;
    return (
        <ChartBlock title={title} note={note} legend={[['Signalées', 'var(--chart-open)'], ['Remises en service', 'var(--chart-close)']]}
            table={{ head: ['Période', 'Signalées', 'Remises'], rows: [...data].reverse().map((d) => [d.full, d.opened, d.closed]) }}>
            <div ref={ref} className={`relative ${className}`}>
                {width > 0 && <svg width={width} height={height} className="absolute touch-pan-y" role="img" aria-label={`${title} : ${data.reduce((n, d) => n + d.opened, 0)} pannes signalées, ${data.reduce((n, d) => n + d.closed, 0)} remises en service`} onPointerLeave={() => setAt(null)}>
                    {Array.from({ length: roof / step + 1 }, (_, i) => i * step).map((t) => <g key={t}><line x1={left} x2={width} y1={y(t)} y2={y(t)} stroke="var(--line)" /><text x={left - 8} y={y(t) + 4} textAnchor="end" className="fill-mute text-[12px] tabular-nums">{t}</text></g>)}
                    {data.map((d, i) => {
                        const mid = left + band * (i + 0.5);
                        return (
                            <g key={d.key} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)}>
                                <rect x={left + band * i} y={top} width={band} height={bottom - top} fill={at === i ? 'var(--line)' : 'transparent'} opacity="0.5" />
                                {column(mid - bar - 1, d.opened, 'var(--chart-open)', i)}{column(mid + 1, d.closed, 'var(--chart-close)', i)}
                                {(data.length - 1 - i) % every === 0 && <text x={i === data.length - 1 && band < 60 ? width : mid} y={height - 6} textAnchor={i === data.length - 1 && band < 60 ? 'end' : 'middle'} className="fill-mute text-[12px]">{d.tick}</text>}
                            </g>
                        );
                    })}
                </svg>}
                {p && <Tip x={left + band * (at! + 0.5)} width={width}><span className="text-mute">{p.full}</span><br /><strong>{p.opened}</strong> {p.opened > 1 ? 'signalées' : 'signalée'}, <strong>{p.closed}</strong> {p.closed > 1 ? 'remises' : 'remise'} en service</Tip>}
            </div>
        </ChartBlock>
    );
}

export const weekPairs = (weeks: Trends['weeks']): Pair[] => weeks.map((w) => ({ key: w.from, tick: dayShort(w.from), full: `7 jours dès le ${dayShort(w.from)}`, opened: w.opened, closed: w.closed }));

/** Quel type souffre le plus : la barre entière est le parc, la partie rouge est en panne. */
export function TypeChart({ types }: { types: Trends['types'] }) {
    const { ref, seen } = useFrame();
    const max = Math.max(1, ...types.map((t) => t.total));
    const down = types.reduce((n, t) => n + t.down, 0);
    return (
        <ChartBlock title="Quel type est touché" note={down ? 'En panne maintenant, sur toutes les machines de ce type.' : 'Aucune machine en panne maintenant.'} table={{ head: ['Type', 'En panne', 'Total'], rows: types.map((t) => [t.label, t.down, t.total]) }}>
            <div ref={ref}><ul className="space-y-2.5">{types.map((t, i) => (
                <li key={t.type}><div className="flex justify-between gap-3 text-[0.95rem] leading-tight"><span>{t.label}</span><span className="text-mute"><strong className={t.down ? 'text-ink' : ''}>{t.down}</strong> sur {t.total}</span></div>
                    <div aria-hidden="true" className={`grow-x mt-1 flex h-2.5 gap-0.5 ${seen ? 'on' : ''}`} style={{ width: `${(t.total / max) * 100}%`, transitionDelay: `${i * 35}ms` }}>{t.down > 0 && <span className="rounded-[3px] bg-(--chart-open)" style={{ flex: t.down }} />}{t.total > t.down && <span className="rounded-[3px] bg-up opacity-30" style={{ flex: t.total - t.down }} />}</div></li>
            ))}</ul></div>
        </ChartBlock>
    );
}

/** Les trois lectures ensemble, pour l'agence, l'hôpital et la démonstration. */
export function TrendCharts({ t }: { t: Trends }) {
    return <div className="panel grid gap-x-10 gap-y-8 p-4 sm:p-6 lg:grid-cols-2 xl:grid-cols-[1.25fr_1.25fr_1fr]"><StandingChart days={t.days} /><FlowChart data={weekPairs(t.weeks)} note="Les douze dernières semaines." /><TypeChart types={t.types} /></div>;
}

const TONE: Record<MachineStatus, string> = { in_service: 'bg-up opacity-35', degraded: 'bg-wait', down: 'bg-(--chart-open)', retired: 'bg-edge' };

/** Six mois de la vie d'une machine, sur une seule ligne. Sa hauteur dit aussi l'état, sans la couleur. */
export function Lifeline({ line }: { line: { from: string; to: string; bands: { status: MachineStatus; from: string; to: string }[] } }) {
    const [a, b] = [Date.parse(line.from), Date.parse(line.to)];
    const span = (x: { from: string; to: string }) => Date.parse(x.to) - Date.parse(x.from);
    const stops = line.bands.filter((x) => x.status === 'down');
    const lost = stops.reduce((n, x) => n + span(x), 0) / 86_400_000;
    const long = (ms: number) => (ms >= 172_800_000 ? `${Math.round(ms / 86_400_000)} jours` : `${Math.max(1, Math.round(ms / 3_600_000))} h`);
    const shown = [...new Set(line.bands.map((x) => x.status))];
    if (!line.bands.length) return null;
    return (
        <ChartBlock title="Six mois de vie" note={stops.length ? `${plural(stops.length, 'arrêt')}, ${lost < 1 ? 'moins d\'un jour' : plural(Math.round(lost), 'jour')} sans servir au total.` : 'Aucun arrêt.'}
            table={{ head: ['Début', 'État', 'Durée'], rows: [...line.bands].reverse().map((x) => [new Date(x.from).toLocaleString('fr', { dateStyle: 'medium', timeStyle: 'short' }), STATUS_LABEL[x.status], long(span(x))]) }}>
            <div className="relative h-11 border-b-2 border-ink" role="img" aria-label={line.bands.map((x) => `${STATUS_LABEL[x.status]} pendant ${long(span(x))}`).join(', ')}>
                {line.bands.map((x) => <span key={x.from} title={`${STATUS_LABEL[x.status]}, ${long(span(x))}, dès le ${date(x.from)}`} className={`absolute bottom-0 rounded-t-[3px] ${TONE[x.status]} ${x.status === 'in_service' ? 'h-9' : x.status === 'degraded' ? 'h-6' : 'h-3'}`} style={{ left: `${((Date.parse(x.from) - a) / (b - a)) * 100}%`, width: `max(3px, calc(${(span(x) / (b - a)) * 100}% - 2px))` }} />)}
            </div>
            <div className="mt-1 flex justify-between text-sm text-mute"><span>{date(line.from)}</span><span>Aujourd'hui</span></div>
            <ul className="mt-1 flex flex-wrap gap-x-5 text-[0.95rem]">{shown.map((s) => <li key={s} className="flex items-end gap-2"><span className={`mb-1.5 w-3 rounded-t-[3px] ${TONE[s]} ${s === 'in_service' ? 'h-4' : s === 'degraded' ? 'h-3' : 'h-1.5'}`} />{STATUS_LABEL[s]}</li>)}</ul>
        </ChartBlock>
    );
}
