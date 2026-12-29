import { date } from '@/shared/text';
import { Link, router, useForm } from '@inertiajs/react';
import { GUIDE, initials } from '../roles';
import { Check, Input, usePageProps } from '../ui/kit';
import { PasswordInput } from '../ui/Password';
import { Shell } from '../ui/Shell';

type P = { name: string; email: string; phone: string | null; notify_email: boolean; notify_sms: boolean; since: string | null; demo: boolean };

export default function Profile({ profile: p }: { profile: P }) {
    const { auth } = usePageProps();
    const f = useForm({ name: p.name, phone: p.phone ?? '' });
    const k = useForm({ current_password: '', password: '', password_confirmation: '' });
    if (!auth) return null;
    const g = GUIDE[auth.role];
    const save = (x: Partial<P>) => router.post('/notifications/preferences', { notify_email: p.notify_email, notify_sms: p.notify_sms, ...x }, { preserveScroll: true });
    return (
        <Shell title="Mon profil">
            <section aria-label="Identité" className="panel mb-8 flex flex-wrap items-center gap-x-5 gap-y-3 p-5">
                <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-up font-title text-2xl font-extrabold text-on" aria-hidden="true">{initials(p.name)}</span>
                <div className="min-w-0 flex-1 basis-52"><h2 className="text-2xl">{p.name}</h2><p className="text-mute">{auth.roleLabel}{auth.hospital ? `, ${auth.hospital.name}` : ', tous les hôpitaux'}</p><p className="break-all text-mute">{p.email}</p></div>
                {p.since && <p className="text-sm text-mute">Compte ouvert le {date(p.since)}</p>}
            </section>
            <div className="grid gap-10 lg:grid-cols-2">
                <form aria-labelledby="info" className="space-y-4" onSubmit={(e) => { e.preventDefault(); f.put('/profil', { preserveScroll: true }); }}>
                    <h2 id="info" className="text-xl">Mes informations</h2>
                    <Input label="Nom" required maxLength={120} autoComplete="name" value={f.data.name} onChange={(e) => f.setData('name', e.target.value)} error={f.errors.name} />
                    <Input label="Téléphone" type="tel" autoComplete="tel" hint="Pour les SMS urgents." value={f.data.phone} onChange={(e) => f.setData('phone', e.target.value)} error={f.errors.phone} />
                    <button className="btn btn-main" disabled={f.processing}>Enregistrer</button>
                    <p className="text-sm text-mute">L'e-mail, le rôle et l'hôpital sont changés par l'agence nationale ou l'administrateur.</p>
                </form>
                <section aria-labelledby="warn"><h2 id="warn" className="mb-2 text-xl">Me prévenir</h2><p className="text-mute">Les notifications arrivent toujours dans Telema. Vous pouvez aussi les recevoir :</p><Check label="Par e-mail" checked={p.notify_email} onChange={(v) => save({ notify_email: v })} /><Check label="Par SMS, pour l'urgent" checked={p.notify_sms} onChange={(v) => save({ notify_sms: v })} /></section>
                <section aria-labelledby="pass"><h2 id="pass" className="mb-4 text-xl">Mot de passe</h2>
                    {p.demo ? <p className="rounded-xl bg-info-wash p-4">Ce compte de test est partagé entre les visiteurs. Son mot de passe ne se change pas.</p> : (
                        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); k.put('/profil/mot-de-passe', { preserveScroll: true, onSuccess: () => k.reset() }); }}>
                            <PasswordInput label="Mot de passe actuel" autoComplete="current-password" value={k.data.current_password} onChange={(v) => k.setData('current_password', v)} error={k.errors.current_password} />
                            <PasswordInput label="Nouveau mot de passe" hint="12 caractères au moins." autoComplete="new-password" value={k.data.password} onChange={(v) => k.setData('password', v)} error={k.errors.password} />
                            <PasswordInput label="Encore une fois" autoComplete="new-password" value={k.data.password_confirmation} onChange={(v) => k.setData('password_confirmation', v)} />
                            <button className="btn btn-main" disabled={k.processing}>Changer le mot de passe</button>
                        </form>
                    )}
                </section>
                <section aria-labelledby="can"><h2 id="can" className="mb-3 text-xl">Ce que je peux faire</h2><ul className="list-disc space-y-1 pl-5">{g.can.map((c) => <li key={c}>{c}</li>)}</ul><p className="mt-2 text-mute">{g.cannot}</p><Link href="/guide" className="btn btn-plain mt-4">Revoir le guide</Link></section>
            </div>
        </Shell>
    );
}
