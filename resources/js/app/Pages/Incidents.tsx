import type { IncidentRow, Option, Paged } from '../types';
import { applyFilters, Empty, IncidentList, Pager, Search, useLiveReload, usePageProps } from '../ui/kit';
import { Select } from '../ui/Select';
import { Shell } from '../ui/Shell';

type F = { state: string; type: string; q: string };
export default function Incidents({ page, filters, types, statuses }: { page: Paged<IncidentRow>; filters: F; types: Option[]; statuses: Option[] }) {
    const { auth } = usePageProps();
    useLiveReload(['page', 'auth']);
    const set = (f: Partial<F>) => applyFilters({ ...filters, ...f });
    return (
        <Shell title="Pannes">
            <div className="mb-5 grid gap-3 sm:grid-cols-3">
                <Search label="Chercher" value={filters.q} onChange={(q) => set({ q })} />
                <Select label="État" value={filters.state} onChange={(state) => set({ state })} options={[{ value: 'open', label: 'Toutes les pannes ouvertes' }, { value: 'closed', label: 'Pannes closes' }, ...statuses]} />
                <Select label="Type de machine" value={filters.type} onChange={(type) => set({ type })} options={[{ value: '', label: 'Tous les types' }, ...types]} />
            </div>
            <p className="mb-2 text-mute" role="status">{page.total} {page.total > 1 ? 'pannes' : 'panne'}</p>
            <div className="panel overflow-hidden">{page.rows.length ? <IncidentList rows={page.rows} showHospital={auth?.role !== 'manager'} /> : <Empty title="Aucune panne ici">Changez les filtres pour élargir la recherche.</Empty>}</div>
            <Pager page={page} />
        </Shell>
    );
}
