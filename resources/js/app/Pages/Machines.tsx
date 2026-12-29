import { Machine, StatusTag, type MachineStatus, type MachineType } from '@/shared/Machine';
import { Link } from '@inertiajs/react';
import type { Option, Paged } from '../types';
import { applyFilters, Empty, Pager, Search } from '../ui/kit';
import { Select } from '../ui/Select';
import { Shell } from '../ui/Shell';

export type Row = { id: number; name: string; type: MachineType; typeLabel: string; service: string; model: string; serial: string | null; code: string; status: MachineStatus; watch: boolean; hospital: string | null };
type F = { q: string; type: string; status: string };

export default function Machines({ page, filters, types, canManage }: { page: Paged<Row>; filters: F; types: Option[]; canManage: boolean }) {
    const set = (f: Partial<F>) => applyFilters({ ...filters, ...f });
    return (
        <Shell title="Machines" actions={canManage && <><Link href="/importer" className="btn btn-plain">Importer un fichier</Link><Link href="/machines/ajouter" className="btn btn-main">Ajouter une machine</Link></>}>
            <div className="mb-5 grid gap-3 sm:grid-cols-3">
                <Search label="Chercher par nom, code, série ou service" value={filters.q} onChange={(q) => set({ q })} />
                <Select label="Type" value={filters.type} onChange={(type) => set({ type })} options={[{ value: '', label: 'Tous les types' }, ...types]} />
                <Select label="État" value={filters.status} onChange={(status) => set({ status })} options={[{ value: '', label: 'Tous les états' }, { value: 'in_service', label: 'En service' }, { value: 'degraded', label: 'Marche mal' }, { value: 'down', label: 'En panne' }, { value: 'watch', label: 'À surveiller' }, { value: 'retired', label: 'Réformées' }]} />
            </div>
            <p className="mb-2 text-mute" role="status">{page.total} {page.total > 1 ? 'machines' : 'machine'}</p>
            <div className="panel overflow-hidden">
                {page.rows.length ? <ul className="cascade divide-y divide-line">{page.rows.map((m) => (
                    <li key={m.id}><Link href={`/machines/${m.id}`} className="group flex items-center gap-4 px-4 py-2.5 transition-colors duration-150 hover:bg-ground">
                        <Machine type={m.type} status={m.status} size={52} ground />
                        <span className="min-w-0 flex-1 sm:grid sm:grid-cols-[1.4fr_1fr] sm:items-center sm:gap-4">
                            <span className="block leading-tight"><span className="font-bold group-hover:underline">{m.name}</span><span className="block text-[0.95rem] text-mute">{m.hospital && !canManage ? `${m.hospital}, ` : ''}{m.service}</span></span>
                            <span className="hidden text-[0.95rem] text-mute sm:block">{m.model}<br />code {m.code}</span>
                        </span>
                        <span className="flex flex-col items-end gap-1"><StatusTag status={m.status} type={m.type} />{m.watch && <span className="text-sm font-bold text-wait">À surveiller</span>}</span>
                    </Link></li>
                ))}</ul> : <Empty title="Aucune machine trouvée">{canManage ? 'Changez les filtres, ajoutez une machine ou importez votre inventaire.' : 'Changez les filtres pour élargir la recherche.'}</Empty>}
            </div>
            <Pager page={page} />
        </Shell>
    );
}
