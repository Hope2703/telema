import { ago, plural } from '@/shared/text';
import { router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import type { Option, Paged } from '../types';
import { applyFilters, Check, Dialog, Empty, Input, Pager, Search, Secret } from '../ui/kit';
import { Select } from '../ui/Select';
import { Shell } from '../ui/Shell';

type U = { id: number; name: string; email: string; role: string; roleLabel: string; hospital: string | null; hospital_id: number | null; phone: string | null; active: boolean; me: boolean; locked: boolean };

type Ask = { id: number; name: string; email: string; phone: string | null; hospital_id: number | null; hospital: string | null; roleLabel: string; message: string | null; at: string };

/** Une demande venue du site : on vérifie l'hôpital, puis on accepte ou on refuse. */
function Request({ r, hospitals }: { r: Ask; hospitals: { id: number; name: string }[] }) {
    const [hospital, setHospital] = useState(r.hospital_id?.toString() ?? '');
    const [busy, setBusy] = useState(false);
    const [refusing, setRefusing] = useState(false);
    const [reason, setReason] = useState('');
    const answer = (verb: 'accepter' | 'refuser') => router.post(`/demandes/${r.id}/${verb}`, verb === 'accepter' ? { hospital_id: hospital } : { reason }, { preserveScroll: true, onStart: () => setBusy(true), onFinish: () => setBusy(false) });
    return (
        <li className="grid gap-x-6 gap-y-3 p-4 md:grid-cols-[1fr_15rem_auto] md:items-end">
            <div className="min-w-0 leading-snug md:self-center"><strong>{r.name}</strong>, {r.roleLabel.toLowerCase()}<span className="block text-[0.95rem] break-all text-mute">{r.email}{r.phone && ` · ${r.phone}`} · {ago(r.at)}</span>{!r.hospital_id && <span className="block">Hôpital écrit par la personne : <strong>{r.hospital}</strong></span>}{r.message && <span className="block">« {r.message} »</span>}</div>
            <Select label={`Hôpital de ${r.name}`} value={hospital} placeholder="Choisir l'hôpital" options={hospitals.map((h) => ({ value: String(h.id), label: h.name }))} onChange={setHospital} />
            <div className="flex gap-2"><button type="button" className="btn btn-main" disabled={!hospital || busy} onClick={() => answer('accepter')} aria-label={`Accepter ${r.name}`}>Accepter</button><button type="button" className="btn btn-plain" disabled={busy} onClick={() => setRefusing(true)} aria-label={`Refuser ${r.name}`}>Refuser</button></div>
            <Dialog open={refusing} onClose={() => setRefusing(false)} title={`Refuser la demande de ${r.name} ?`}>
                <form onSubmit={(e) => { e.preventDefault(); setRefusing(false); answer('refuser'); }}>
                    <p className="mb-4">La personne reçoit un e-mail. Une raison courte l'aide à corriger sa demande.</p>
                    <Input label="Raison" maxLength={250} value={reason} onChange={(e) => setReason(e.target.value)} />
                    <button className="btn btn-danger mt-5 w-full">Refuser et prévenir</button>
                </form>
            </Dialog>
        </li>
    );
}

export default function Users({ page, q, hospitals, roles, requests }: { requests: Ask[]; page: Paged<U>; q: string; hospitals: { id: number; name: string }[]; roles: Option[] }) {
    const [edit, setEdit] = useState<U | 'new' | null>(null);
    return (
        <Shell title="Comptes" actions={<button className="btn btn-main" onClick={() => setEdit('new')}>Créer un compte</button>}>
            <Secret label="Lien pour choisir le mot de passe, à transmettre à la personne. Il est aussi parti par e-mail." />
            {requests.length > 0 && <section aria-labelledby="asks" className="mb-9"><h2 id="asks" className="mb-3 text-xl">{plural(requests.length, 'demande de compte', 'demandes de compte')}</h2><ul className="panel divide-y divide-line">{requests.map((r) => <Request key={r.id} r={r} hospitals={hospitals} />)}</ul></section>}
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
