import { Link, useForm } from '@inertiajs/react';
import { Machine, type MachineType } from '@/shared/Machine';
import type { Option } from '../types';
import { Input } from '../ui/kit';
import { Select } from '../ui/Select';
import { Shell } from '../ui/Shell';

type M = { id: number; type: string; name: string; brand: string; model: string; serial: string | null; service: string; commissioned_on: string | null; maintenance_every_days: number | null; next_maintenance_on: string | null };

export default function MachineForm({ machine: m, types }: { machine: M | null; types: Option[] }) {
    const f = useForm({
        type: m?.type ?? 'incubator', name: m?.name ?? '', brand: m?.brand ?? '', model: m?.model ?? '', serial: m?.serial ?? '', service: m?.service ?? '', commissioned_on: m?.commissioned_on ?? '',
        maintenance_every_days: m?.maintenance_every_days?.toString() ?? '', next_maintenance_on: m?.next_maintenance_on ?? '',
    });
    const field = (k: Exclude<keyof typeof f.data, 'type'>) => ({ value: f.data[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => f.setData(k, e.target.value), error: f.errors[k] });
    return (
        <Shell title={m ? `Modifier ${m.name}` : 'Ajouter une machine'}>
            <form className="grid max-w-4xl gap-8 md:grid-cols-[1fr_12rem]" onSubmit={(e) => { e.preventDefault(); if (m) f.put(`/machines/${m.id}`); else f.post('/machines'); }}>
                <div className="grid gap-4 sm:grid-cols-2">
                    <Select label="Type" value={f.data.type} onChange={(v) => f.setData('type', v)} options={types} error={f.errors.type} />
                    <Input label="Nom" required maxLength={80} placeholder="Couveuse 4" {...field('name')} />
                    <Input label="Service" required maxLength={80} {...field('service')} /><Input label="Numéro de série" maxLength={80} {...field('serial')} />
                    <Input label="Marque" required maxLength={60} {...field('brand')} /><Input label="Modèle" required maxLength={60} {...field('model')} />
                    <Input label="Mise en service" type="date" {...field('commissioned_on')} /><Input label="Maintenance tous les… jours" type="number" min={1} max={1825} inputMode="numeric" {...field('maintenance_every_days')} />
                    <Input label="Prochaine maintenance" type="date" {...field('next_maintenance_on')} />
                </div>
                <div className="max-md:hidden"><Machine type={f.data.type as MachineType} status="in_service" size={180} ground /></div>
                <div className="flex flex-wrap gap-2"><button className="btn btn-main" disabled={f.processing}>{m ? 'Enregistrer' : 'Ajouter la machine'}</button><Link href={m ? `/machines/${m.id}` : '/machines'} className="btn btn-quiet">Annuler</Link></div>
            </form>
        </Shell>
    );
}
