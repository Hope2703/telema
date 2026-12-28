import { plural } from '@/shared/text';
import { router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import type { Option, Paged } from '../types';
import { applyFilters, Check, Dialog, Empty, Input, Pager, Search, Secret } from '../ui/kit';
import { Select } from '../ui/Select';
import { Shell } from '../ui/Shell';

type U = { id: number; name: string; email: string; role: string; roleLabel: string; hospital: string | null; hospital_id: number | null; phone: string | null; active: boolean; me: boolean; locked: boolean };

export default function Users({ page, q, hospitals, roles }: { page: Paged<U>; q: string; hospitals: { id: number; name: string }[]; roles: Option[] }) {
    const [edit, setEdit] = useState<U | 'new' | null>(null);
    return (
        <Shell title="Comptes" actions={<button className="btn btn-main" onClick={() => setEdit('new')}>Créer un compte</button>}>
            <Secret label="Lien pour choisir le mot de passe, à transmettre à la personne. Il est aussi parti par e-mail." />
            <div className="mb-5 max-w-md"><Search label="Chercher par nom ou e-mail" value={q} onChange={(v) => applyFilters({ q: v })} /></div>
            <p className="mb-2 text-mute" role="status">{plural(page.total, 'compte')}</p>
            <ul className="panel divide-y divide-line">
                {page.rows.map((u) => <li key={u.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3"><div className="min-w-0 flex-1 basis-40 leading-tight"><strong>{u.name}</strong>{!u.active && <span className="ml-2 rounded bg-line px-1.5 text-sm font-bold">Désactivé</span>}<br /><span className="text-[0.95rem] break-all text-mute">{u.email}</span></div><p className="text-[0.95rem] max-sm:order-last max-sm:basis-full sm:basis-52 leading-tight">{u.roleLabel}<br /><span className="text-mute">{u.hospital}</span></p>{!u.locked && <button className="btn btn-plain" onClick={() => setEdit(u)} aria-label={`Modifier ${u.name}`}>Modifier</button>}</li>)}
                {!page.rows.length && <li><Empty title="Aucun compte trouvé" /></li>}
            </ul>
            <Pager page={page} />
            <Dialog open={!!edit} onClose={() => setEdit(null)} title={edit === 'new' ? 'Créer un compte' : 'Modifier le compte'}>{edit && <Form user={edit === 'new' ? null : edit} hospitals={hospitals} roles={roles} close={() => setEdit(null)} />}</Dialog>
        </Shell>
    );
}

function Form({ user: u, hospitals, roles, close }: { user: U | null; hospitals: { id: number; name: string }[]; roles: Option[]; close: () => void }) {
    const f = useForm({ name: u?.name ?? '', email: u?.email ?? '', role: u?.role ?? 'technician', hospital_id: u?.hospital_id?.toString() ?? '', phone: u?.phone ?? '', active: u?.active ?? true });
    const done = { preserveScroll: true, onSuccess: close };
    return (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (u) f.put(`/comptes/${u.id}`, done); else f.post('/comptes', done); }}>
            <Input label="Nom" required maxLength={120} value={f.data.name} onChange={(e) => f.setData('name', e.target.value)} error={f.errors.name} />
            <Input label="E-mail" type="email" required value={f.data.email} onChange={(e) => f.setData('email', e.target.value)} error={f.errors.email} />
            <Select label="Rôle" value={f.data.role} options={roles} onChange={(v) => f.setData('role', v)} error={f.errors.role} />
            {!['agency', 'admin'].includes(f.data.role) && <Select label="Hôpital" value={f.data.hospital_id} options={hospitals.map((h) => ({ value: String(h.id), label: h.name }))} onChange={(v) => f.setData('hospital_id', v)} error={f.errors.hospital_id} />}
            <Input label="Téléphone" type="tel" hint="Pour les SMS urgents." value={f.data.phone} onChange={(e) => f.setData('phone', e.target.value)} error={f.errors.phone} />
            {u && !u.me && <Check label="Compte actif" checked={f.data.active} onChange={(v) => f.setData('active', v)} />}
            <button className="btn btn-main w-full" disabled={f.processing}>{u ? 'Enregistrer' : 'Créer et envoyer le lien'}</button>
            {u && <button type="button" className="btn btn-quiet w-full" onClick={() => router.post(`/comptes/${u.id}/lien`, {}, done)}>Créer un nouveau lien de mot de passe</button>}
        </form>
    );
}
