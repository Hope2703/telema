import { LIVE_LABEL, useLive } from '@/shared/live';
import { plural } from '@/shared/text';
import { Logo } from '@/shared/Machine';
import { Head, router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import type { Option, Sister, Snapshot, Trends } from '../types';
import { Feed, Figures, HospitalList, MaxAlert, summary, useTick } from '../ui/Board';
import { TrendCharts } from '../ui/Chart';
import { applyFilters, Definition, usePageProps } from '../ui/kit';
import { MapView } from '../ui/MapView';
import { Select } from '../ui/Select';
import { Shell } from '../ui/Shell';

type F = { province: string | null; type: string | null; state: string | null };

/** L'alerte la plus grave relie l'hôpital touché à la machine la plus proche. */
export function linkOf(s: Snapshot, selected: number | null) {
    const alert = s.alerts.find((a) => a.type === 'last_standing' && a.hospital.id === selected);
    const sister = (alert?.facts.sisters as Sister[] | undefined)?.[0];
    return alert && sister ? { from: alert.hospital.id, to: sister } : null;
}

/** Kinshasa ou tout le pays : le premier choix de la page, avec ce qui se passe de chaque côté. */
function Zones({ s, kinshasa, onChange }: { s: Snapshot; kinshasa: boolean; onChange: (province: string) => void }) {
    const tabs = [['CD-KN', 'Kinshasa', s.zones.kinshasa, kinshasa], ['tout', 'Tout le pays', s.zones.country, !kinshasa]] as const;
    return (
        <div role="group" aria-label="Zone affichée" className="grid grid-cols-2 rounded-xl border border-edge bg-panel p-1 max-sm:w-full">
            {tabs.map(([value, label, z, on]) => <button key={value} type="button" aria-pressed={on} onClick={() => onChange(value)} className={`min-h-12 rounded-lg px-4 text-left leading-tight transition-colors duration-150 sm:min-w-48 ${on ? 'bg-ink text-ground' : 'hover:bg-ground'}`}><strong className="block">{label}</strong><span className={`block text-sm ${on ? '' : 'text-mute'}`}>{summary(z.hospitals)}, {z.down ? `${z.down} en panne` : 'tout est debout'}</span></button>)}
        </div>
    );
}

export default function National({ initial, filters, definitions, provinces, types, trends }: { trends: Trends; initial: Snapshot; filters: F; definitions: Record<string, string>; provinces: Option[]; types: Option[] }) {
    const { reverb } = usePageProps();
    const kinshasa = filters.province === 'CD-KN';
    const query = new URLSearchParams(Object.entries(filters).filter((e): e is [string, string] => !!e[1])).toString();
    const { data, state } = useLive<Snapshot>(`/national/donnees${query ? `?${query}` : ''}`, initial, 'private-national', reverb);
    const [selected, setSelected] = useState<number | null>(null);
    const [wall, setWall] = useState(false);
    useTick();
    const s = data ?? initial;
    const max = s.alerts.filter((a) => a.level === 'max');
    const set = (f: Partial<F>) => applyFilters({ ...filters, ...f, province: (f.province ?? filters.province) || 'tout' } as Record<string, string>);

    useEffect(() => {
        const out = () => { if (!document.fullscreenElement) setWall(false); };
        const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setWall(false); };
        document.addEventListener('fullscreenchange', out);
        document.addEventListener('keydown', key);
        return () => { document.removeEventListener('fullscreenchange', out); document.removeEventListener('keydown', key); };
    }, []);
    // Grand écran : la dernière alerte maximale prend la carte, sans que personne touche à rien.
    const newest = max[0]?.type === 'last_standing' ? max[0].hospital.id : null;
    useEffect(() => { if (wall) setSelected(newest); }, [wall, newest]);

    // Les compteurs du menu suivent le direct, comme la carte.
    const latest = s.feed[0]?.id;
    const seen = useRef(latest);
    useEffect(() => { if (seen.current !== latest) { seen.current = latest; router.reload({ only: ['counts', 'auth', 'trends'] }); } }, [latest]);

    const live = <span className={`inline-flex items-center gap-2 text-sm font-bold ${state === 'offline' ? 'text-down' : 'text-mute'}`} role="status"><span className={`h-2.5 w-2.5 rounded-full ${state === 'live' ? 'bg-up' : state === 'offline' ? 'bg-down' : 'bg-wait'}`} />{LIVE_LABEL[state]}</span>;
    const link = linkOf(s, selected);

    if (wall) return (
        <div className="dark fixed inset-0 z-50 grid grid-rows-[auto_auto_1fr] gap-4 overflow-auto bg-ground p-5 text-ink">
            <Head title="Grand écran" />
            <header className="flex items-center justify-between gap-4"><div className="flex items-center gap-4"><Logo /><h1 className="hidden text-xl font-normal text-mute sm:block">{kinshasa ? 'Kinshasa' : 'Machines debout'}, {summary(s.hospitals.length)}</h1></div><div className="flex items-center gap-4"><span className="mr-2">{live}</span><button className="btn btn-plain" onClick={() => { setWall(false); if (document.fullscreenElement) void document.exitFullscreen(); }}>Quitter</button></div></header>
            <Figures s={s} definitions={definitions} big />
            <div className="grid min-h-0 gap-4 lg:grid-cols-[1fr_24rem]">
                <MapView hospitals={s.hospitals} selected={selected} onSelect={setSelected} link={link} province={filters.province} dark className="panel min-h-[24rem]" />
                <div className="flex min-h-0 flex-col gap-4">{max.slice(0, 1).map((a) => <MaxAlert key={a.id} alert={a} />)}<section className="panel min-h-0 flex-1 overflow-hidden"><h2 className="px-4 pt-3 text-lg">Derniers événements</h2><Feed s={s} limit={8} /></section></div>
            </div>
            <p className="text-center text-sm text-mute">Démonstration non officielle, données fictives</p>
        </div>
    );

    return (
        <Shell title="Vue nationale" wide actions={<><span className="mr-2">{live}</span><button className="btn btn-plain" onClick={() => { setWall(true); void document.documentElement.requestFullscreen?.().catch(() => {}); }}>Grand écran</button></>}>
            <div className="mb-5 flex flex-wrap items-end gap-3">
                <Zones s={s} kinshasa={kinshasa} onChange={(province) => { setSelected(null); set({ province }); }} />
                {!kinshasa && <Select className="min-w-44 flex-1 sm:flex-none" label="Province" value={filters.province ?? 'tout'} onChange={(province) => { setSelected(null); set({ province }); }} options={[{ value: 'tout', label: 'Toutes les provinces' }, ...provinces]} />}
                <Select className="min-w-44 flex-1 sm:flex-none" label="Type de machine" value={filters.type ?? ''} onChange={(type) => set({ type })} options={[{ value: '', label: 'Tous les types' }, ...types]} />
                <Select className="min-w-44 flex-1 sm:flex-none" label="État" value={filters.state ?? ''} onChange={(st) => set({ state: st })} options={[{ value: '', label: 'Tous les états' }, { value: 'vital', label: 'Panne vitale' }, { value: 'down', label: 'Avec une panne' }, { value: 'ok', label: 'Tout est debout' }, { value: 'stale', label: 'Donnée ancienne' }]} />
            </div>
            {s.elsewhere > 0 && <p role="status" className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-down-wash py-1.5 pr-1.5 pl-4 font-bold text-down">Hors de cette vue : {plural(s.elsewhere, 'hôpital a perdu sa dernière machine vitale', 'hôpitaux ont perdu leur dernière machine vitale')}.<button type="button" className="btn btn-plain" onClick={() => set({ province: 'tout' })}>Voir tout le pays</button></p>}
            <Figures s={s} definitions={definitions} />
            <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_22rem]">
                <div id="carte" className="panel overflow-hidden"><MapView hospitals={s.hospitals} selected={selected} onSelect={setSelected} link={link} province={filters.province} className="h-[clamp(24rem,70vh,46rem)]" /></div>
                {/* Petit écran : l'alerte passe avant la carte. Grand écran : elle reste à côté, sans la repousser. */}
                <div className="contents xl:flex xl:flex-col xl:gap-5">
                {max.length > 0 && <section aria-label="Alertes maximales" className="grid gap-3 max-xl:order-first">{max.map((a) => <MaxAlert key={a.id} alert={a} onShow={() => { setSelected(a.hospital.id); document.getElementById('carte')?.scrollIntoView({ block: 'center' }); }} />)}</section>}
                <section className={`panel flex flex-col overflow-hidden ${max.length ? 'xl:max-h-80' : 'xl:max-h-[clamp(24rem,70vh,46rem)]'}`}><h2 className="border-b border-line px-4 py-3 text-lg">Derniers événements</h2><div className="overflow-y-auto" tabIndex={0} role="region" aria-label="Flux des événements"><Feed s={s} limit={30} /></div></section>
                </div>
            </div>
            <section aria-labelledby="tendances" className="mt-8"><h2 id="tendances" className="mb-3 text-xl">Avec le temps</h2><TrendCharts t={trends} /></section>
            <section className="mt-8"><h2 className="mb-3 flex text-xl">{summary(s.hospitals.length)}<Definition label="Disponibilité" text={definitions.availability ?? ''} /></h2><div className="panel overflow-hidden">{s.hospitals.length ? <HospitalList hospitals={s.hospitals} selected={selected} onSelect={setSelected} /> : <p className="p-6 text-mute">Aucun hôpital ne correspond à ces filtres.</p>}</div></section>
        </Shell>
    );
}
