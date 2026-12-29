import { plural } from '@/shared/text';
import { Link, useForm } from '@inertiajs/react';
import { useState } from 'react';
import type { Option } from '../types';
import { Dialog, Empty, Input } from '../ui/kit';
import { Select } from '../ui/Select';
import { Shell } from '../ui/Shell';

type H = { id: number; name: string; province_code: string; city: string; commune: string | null; lat: number; lng: number; phone: string | null; machines: number };

export default function Hospitals({ hospitals, provinces, communes }: { hospitals: H[]; provinces: Option[]; communes: string[] }) {
    const [edit, setEdit] = useState<H | 'new' | null>(null);
    return (
        <Shell title="Hôpitaux" actions={<button className="btn btn-main" onClick={() => setEdit('new')}>Ajouter un hôpital</button>}>
            <ul className="panel divide-y divide-line">
                {hospitals.map((h) => <li key={h.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3"><div className="min-w-0 flex-1 basis-40 leading-tight"><Link href={`/hopitaux/${h.id}`} className="font-bold hover:underline">{h.name}</Link><br /><span className="text-[0.95rem] text-mute">{h.commune ? `${h.commune}, ${h.city}` : `${h.city}, ${provinces.find((p) => p.value === h.province_code)?.label}`} · {plural(h.machines, 'machine')}</span></div><button className="btn btn-plain" onClick={() => setEdit(h)} aria-label={`Modifier ${h.name}`}>Modifier</button></li>)}
                {!hospitals.length && <li><Empty title="Aucun hôpital">Ajoutez le premier, puis créez le compte de son responsable.</Empty></li>}
            </ul>
            <Dialog open={!!edit} onClose={() => setEdit(null)} title={edit === 'new' ? 'Ajouter un hôpital' : 'Modifier l\'hôpital'}>{edit && <Form h={edit === 'new' ? null : edit} provinces={provinces} communes={communes} close={() => setEdit(null)} />}</Dialog>
        </Shell>
    );
}

function Form({ h, provinces, communes, close }: { h: H | null; provinces: Option[]; communes: string[]; close: () => void }) {
    const f = useForm({ name: h?.name ?? '', province_code: h?.province_code ?? '', city: h?.city ?? '', commune: h?.commune ?? '', lat: h?.lat.toString() ?? '', lng: h?.lng.toString() ?? '', phone: h?.phone ?? '' });
    const field = (k: 'name' | 'city' | 'lat' | 'lng' | 'phone') => ({ value: f.data[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => f.setData(k, e.target.value), error: f.errors[k] });
    const done = { preserveScroll: true, onSuccess: close };
    return (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (h) f.put(`/hopitaux/${h.id}`, done); else f.post('/hopitaux', done); }}>
            <Input label="Nom" required maxLength={120} {...field('name')} />
            <Select label="Province" value={f.data.province_code} options={provinces} onChange={(v) => f.setData((d) => ({ ...d, province_code: v, city: v === 'CD-KN' ? 'Kinshasa' : d.city, commune: v === 'CD-KN' ? d.commune : '' }))} error={f.errors.province_code} />
            {f.data.province_code === 'CD-KN' && <Select label="Commune" value={f.data.commune} options={communes.map((c) => ({ value: c, label: c }))} onChange={(v) => f.setData('commune', v)} error={f.errors.commune} />}
            <Input label="Ville" required maxLength={80} {...field('city')} />
            <div className="grid grid-cols-2 gap-3"><Input label="Latitude" required type="number" step="any" {...field('lat')} /><Input label="Longitude" required type="number" step="any" {...field('lng')} /></div>
            <Input label="Téléphone" type="tel" {...field('phone')} />
            <button className="btn btn-main w-full" disabled={f.processing}>Enregistrer</button>
        </form>
    );
}
