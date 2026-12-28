import { Icon } from '@/field/icons';
import { useSignal } from '@/shared/live';
import { Machine, type MachineStatus, type MachineType } from '@/shared/Machine';
import { ago, dateTime, hours } from '@/shared/text';
import { Link, router, usePage } from '@inertiajs/react';
import { useEffect, useId, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import type { AlertT, IncidentRow, Line, Paged, Shared, Sister } from '../types';

export const usePageProps = () => usePage().props as unknown as Shared;

/** Recharge la page (sans perdre la position) quand quelque chose change dans l'hôpital ou le pays. */
export function useLiveReload(only: string[], hospitalId?: number) {
    const { auth, reverb } = usePageProps();
    const id = hospitalId ?? auth?.hospital?.id;
    return useSignal(id ? `private-hospital.${id}` : 'private-national', reverb, () => router.reload({ only }));
}

export function Input({ label, error, hint, className = '', ...props }: { label: string; error?: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
    const id = useId();
    return (
        <div className={className}>
            <label htmlFor={id} className="mb-1 block font-bold">{label}{!props.required && props.type !== 'search' && props.type !== 'password' && <span className="font-normal text-mute"> (facultatif)</span>}</label>
            {hint && <p id={`${id}-h`} className="mb-1 text-sm text-mute">{hint}</p>}
            <input id={id} className="field" aria-invalid={!!error} aria-describedby={[hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(' ') || undefined} {...props} />
            {error && <p id={`${id}-e`} className="mt-1 text-sm font-bold text-down">{error}</p>}
        </div>
    );
}

export function Check({ label, checked, onChange }: { label: ReactNode; checked: boolean; onChange: (on: boolean) => void }) {
    return (
        <label className="flex min-h-12 items-center gap-3 rounded-lg px-1 py-1.5 has-focus-visible:outline-3 has-focus-visible:outline-info">
            <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 border-edge text-on transition-colors duration-150 peer-checked:border-up peer-checked:bg-up">{checked && <Icon name="check" size={16} />}</span>
            <span>{label}</span>
        </label>
    );
}

export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
    const ref = useRef<HTMLDialogElement>(null);
    const id = useId();
    useEffect(() => { const d = ref.current; if (open && !d?.open) d?.showModal(); if (!open && d?.open) d.close(); }, [open]);
    return (
        <dialog ref={ref} aria-labelledby={id} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} className="enter m-auto w-[min(34rem,calc(100vw-2rem))] overflow-visible rounded-2xl border border-edge bg-panel p-0 text-ink backdrop:bg-ink/45">
            {open && <div className="p-5 sm:p-6"><div className="mb-4 flex items-start justify-between gap-3"><h2 id={id} className="text-2xl">{title}</h2><button type="button" className="btn -mt-2 -mr-2 px-3" onClick={onClose} aria-label="Fermer"><Icon name="close" /></button></div>{children}</div>}
        </dialog>
    );
}

export function Empty({ title, children, type = 'monitor' }: { title: string; children?: ReactNode; type?: MachineType }) {
    return <div className="px-4 py-12 text-center"><Machine type={type} status="in_service" size={104} ground className="mx-auto" /><h2 className="mt-4 text-xl">{title}</h2>{children && <div className="mx-auto mt-1 max-w-md text-mute">{children}</div>}</div>;
}

export function Pager({ page }: { page: Paged<unknown> }) {
    if (page.last <= 1) return null;
    const to = (n: number) => { const u = new URL(location.href); u.searchParams.set('page', String(n)); return u.pathname + u.search; };
    return (
        <nav className="flex items-center justify-between gap-2 py-4" aria-label="Pages">
            {page.current > 1 ? <Link href={to(page.current - 1)} className="btn btn-plain">Précédent</Link> : <span />}
            <span className="text-mute">Page {page.current} sur {page.last}</span>
            {page.current < page.last ? <Link href={to(page.current + 1)} className="btn btn-plain">Suivant</Link> : <span />}
        </nav>
    );
}

/** Applique des filtres dans l'adresse : la page reste partageable et le retour arrière marche. */
export function applyFilters(filters: Record<string, string>) {
    router.get(location.pathname, Object.fromEntries(Object.entries(filters).filter(([, v]) => v)), { preserveState: true, preserveScroll: true, replace: true });
}

export function Search({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
    const [text, setText] = useState(value);
    const first = useRef(true);
    const send = useRef(onChange);
    send.current = onChange;
    useEffect(() => {
        if (first.current) { first.current = false; return; }
        const t = setTimeout(() => send.current(text), 300);
        return () => clearTimeout(t);
    }, [text]);
    return <Input label={label} type="search" value={text} onChange={(e) => setText(e.target.value)} />;
}

export function IncidentList({ rows, showHospital }: { rows: IncidentRow[]; showHospital?: boolean }) {
    return (
        <ul className="divide-y divide-line">
            {rows.map((i) => (
                <li key={i.ref}>
                    <Link href={`/pannes/${i.ref}`} className="group flex items-center gap-3 px-3 py-3 transition-colors duration-150 hover:bg-ground sm:gap-4 sm:px-4">
                        <Machine type={i.machine.type} status={i.closed_at ? 'in_service' : i.severity} size={56} ground />
                        <span className="min-w-0 flex-1">
                            <span className="block leading-snug font-bold group-hover:underline">{i.machine.name}{i.machine.vital && !i.closed_at && <span className="ml-2 rounded bg-down-wash px-1.5 py-0.5 text-xs text-down">Vital</span>}</span>
                            <span className="block text-[0.95rem] text-mute">{showHospital && `${i.hospital} · `}{i.machine.service} · {i.symptom}</span>
                            <span className="block text-sm text-mute sm:hidden">{i.statusLabel}{i.assignee && `, ${i.assignee}`} · {ago(i.since)}</span>
                        </span>
                        <span className="hidden w-56 text-right sm:block"><span className="block font-bold">{i.statusLabel}</span><span className="block text-sm text-mute">{i.assignee ? `${i.assignee} · ` : ''}{ago(i.since)}</span></span>
                    </Link>
                </li>
            ))}
        </ul>
    );
}

export function Timeline({ lines }: { lines: Line[] }) {
    return (
        <ol className="border-l-2 border-line">
            {lines.map((l) => {
                const tone = l.type === 'reported' || l.type === 'worsened' || l.to === 'reopened' ? 'bg-down' : l.to === 'verified' || l.type === 'created' ? 'bg-up' : l.type === 'conflict' ? 'bg-wait' : 'bg-edge';
                return (
                    <li key={l.id} className="relative pb-5 pl-6">
                        <span className={`absolute top-1.5 -left-[8px] h-3.5 w-3.5 rounded-full border-2 border-panel ${tone}`} />
                        <p className="leading-snug font-bold">{l.text}</p>
                        {l.detail && <p className="text-[0.95rem]">{l.detail}</p>}
                        {l.photo && <a href={`/photos/${l.photo}`} target="_blank" rel="noreferrer"><img src={`/photos/${l.photo}`} alt="Photo ajoutée à la panne" className="my-2 max-h-40 rounded-lg" loading="lazy" /></a>}
                        <p className="text-sm text-mute">{l.actor}, <time dateTime={l.at} title={dateTime(l.at)}>{ago(l.at)}</time></p>
                    </li>
                );
            })}
        </ol>
    );
}

/** « Pourquoi cette alerte ? » : la règle en clair et les chiffres exacts qui l'ont déclenchée. */
export function Why({ alert }: { alert: AlertT }) {
    const f = alert.facts as { type?: string; total?: number; standing?: number; minutes?: number; received_at?: string; count?: number; limit?: number; days?: number; model?: string; twins?: { name: string; hospital: string; retired_on: string | null }[] };
    const body = {
        last_standing: <>Règle : l'alerte part quand une panne fait tomber à zéro le nombre de machines debout d'un type vital. Ici, type « {f.type} » : <strong>{f.standing} debout sur {f.total}</strong> dans cet hôpital.</>,
        escalation_manager: <>Règle : une panne vitale restée « signalée » plus de {f.minutes} minutes prévient le responsable. Reçue le {f.received_at && dateTime(f.received_at)}, sans confirmation ni rejet.</>,
        escalation_agency: <>Règle : une panne vitale restée « signalée » plus de {f.minutes} minutes prévient l'agence. Reçue le {f.received_at && dateTime(f.received_at)}, sans confirmation ni rejet.</>,
        recurrent: <>Règle : {f.limit} pannes en {f.days} jours placent la machine « à surveiller ». Ici : <strong>{f.count} pannes</strong>, rejets exclus.</>,
        twin_part: <>Règle : même marque, même modèle, et réformée. Modèle {f.model} : {f.twins?.map((t) => `${t.name} (${t.hospital})`).join(', ')}.</>,
    }[alert.type];
    return <details className="mt-1"><summary className="inline-flex min-h-10 items-center text-[0.95rem] underline decoration-edge underline-offset-4">Pourquoi cette alerte ?</summary><p className="enter rounded-lg bg-ground p-3 text-[0.95rem]">{body}</p></details>;
}

export function Sisters({ list }: { list: Sister[] }) {
    if (!list.length) return <p className="mt-2">Aucun autre hôpital n'a ce type de machine en service.</p>;
    return (
        <div className="mt-2">
            <p className="font-bold">Machine la plus proche</p>
            <ol>{list.map((s, i) => <li key={s.hospital_id} className={i ? 'text-[0.95rem]' : 'text-lg'}><strong>{s.hospital}</strong>, {s.city} : {s.in_service} en service à {Math.max(1, Math.round(s.distance_km)).toLocaleString('fr')} km</li>)}</ol>
            <p className="text-sm text-mute">Distance à vol d'oiseau. À confirmer par téléphone avant tout déplacement.</p>
        </div>
    );
}

export function AlertBox({ alert, link = true, showHospital }: { alert: AlertT; link?: boolean; showHospital?: boolean }) {
    const tone = alert.resolved_at ? 'border-line bg-panel' : { max: 'border-down bg-down-wash', high: 'border-wait bg-wait-wash', info: 'border-line bg-panel' }[alert.level];
    const status: MachineStatus = alert.resolved_at ? 'in_service' : alert.level === 'info' ? 'degraded' : 'down';
    return (
        <article id={`alerte-${alert.id}`} className={`flex gap-4 rounded-xl border p-4 ${tone}`}>
            {alert.machine && <Machine type={alert.machine.type} status={status} size={60} ground className="mt-1 hidden sm:block" />}
            <div className="min-w-0 flex-1">
                <h3 className={`text-lg ${!alert.resolved_at && alert.level === 'max' ? 'text-down' : ''}`}>{alert.label}</h3>
                <p>{alert.message}</p>
                <p className="text-sm text-mute">{showHospital && `${alert.hospital.name} · `}{alert.machine?.name} · {ago(alert.at)}{alert.resolved_at && ` · éteinte ${ago(alert.resolved_at)}`}</p>
                {alert.type === 'last_standing' && !alert.resolved_at && <Sisters list={(alert.facts.sisters ?? []) as Sister[]} />}
                <Why alert={alert} />
                {link && alert.ref && <Link href={`/pannes/${alert.ref}`} className="link inline-flex min-h-10 items-center font-bold">Voir la panne</Link>}
            </div>
        </article>
    );
}

export function Definition({ text, label }: { text: string; label: string }) {
    const [open, setOpen] = useState(false);
    const id = useId();
    return (
        <span className="relative inline-block" onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }} onBlur={() => setOpen(false)}>
            <button type="button" className="ml-1 grid h-6 w-6 place-items-center rounded-full border border-edge text-sm font-bold text-mute hover:text-ink" aria-expanded={open} aria-controls={id} aria-label={`Définition : ${label}`} onClick={() => setOpen(!open)}>?</button>
            <span id={id} hidden={!open} role="note" className="enter panel absolute top-8 left-1/2 z-40 w-64 -translate-x-1/2 border-edge p-3 text-left text-sm leading-snug font-normal text-ink shadow-[0_10px_28px_-12px_rgb(20_33_27/0.35)]">{text}</span>
        </span>
    );
}

/** Les chiffres glissent vers leur nouvelle valeur : on voit qu'ils viennent de changer. */
export function Count({ value }: { value: number }) {
    const [shown, setShown] = useState(value);
    const from = useRef(value);
    useEffect(() => {
        if (from.current === value) return;
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) { from.current = value; setShown(value); return; }
        const [a, start] = [from.current, performance.now()];
        let frame = requestAnimationFrame(function tick(now) {
            const p = Math.min(1, (now - start) / 450);
            setShown(Math.round(a + (value - a) * (1 - (1 - p) ** 3)));
            if (p < 1) frame = requestAnimationFrame(tick); else from.current = value;
        });
        return () => { cancelAnimationFrame(frame); from.current = value; };
    }, [value]);
    return <span className="tabular-nums">{shown}</span>;
}

export const Recovery = ({ value }: { value: number | null }) => (value === null ? <span className="text-lg leading-tight">Pas assez de données</span> : <>{hours(value)}</>);

export function Secret({ label }: { label: string }) {
    const { flash } = usePageProps();
    const [copied, setCopied] = useState(false);
    if (!flash.secret) return null;
    return (
        <div className="enter mb-5 rounded-xl border border-info bg-info-wash p-4">
            <p className="font-bold">{label}</p><p className="mt-1 font-mono text-sm break-all">{flash.secret}</p>
            <button type="button" className="btn btn-plain mt-3" onClick={() => void navigator.clipboard.writeText(flash.secret!).then(() => setCopied(true))}>{copied ? 'Copié' : 'Copier'}</button>
        </div>
    );
}
