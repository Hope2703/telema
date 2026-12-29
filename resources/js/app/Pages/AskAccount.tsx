import { Machine } from '@/shared/Machine';
import { Link, useForm } from '@inertiajs/react';
import { useState } from 'react';
import type { Option } from '../types';
import { Input, usePageProps } from '../ui/kit';
import { Select } from '../ui/Select';
import { AuthFrame } from '../ui/Site';

type H = { id: number; name: string; city: string; commune: string | null };
const OTHER = 'autre';
const DOES: Record<string, string> = { manager: 'Vous confirmez les pannes de votre hôpital et vous choisissez qui répare.', technician: 'Vous recevez les interventions sur votre téléphone et vous réparez.' };

export default function AskAccount({ hospitals, roles }: { hospitals: H[]; roles: Option[] }) {
    const { demo } = usePageProps();
    const [sent, setSent] = useState(false);
    const f = useForm({ name: '', email: '', phone: '', role: 'manager', hospital_id: '', hospital_name: '', message: '' });
    // Hors démonstration, la liste n'est pas publique : on écrit le nom de l'hôpital.
    const other = !hospitals.length || f.data.hospital_id === OTHER;
    f.transform((d) => ({ ...d, hospital_id: other ? '' : d.hospital_id, hospital_name: other ? d.hospital_name : '' }));

    if (sent) return (
        <AuthFrame title="Demande envoyée" back={['/connexion', 'Retour à la connexion']}>
            <Machine type="monitor" status="in_service" size={120} ground />
            <ol className="mt-5 list-decimal space-y-2 pl-5"><li>L'agence nationale lit votre demande.</li><li>Si elle l'accepte, vous recevez un e-mail à <strong className="break-all">{f.data.email}</strong>.</li><li>Le lien de cet e-mail vous fait choisir votre mot de passe. Vous entrez.</li></ol>
            {demo && <p className="mt-5 rounded-xl bg-info-wash p-4">Dans cette démonstration, vous pouvez répondre vous-même : entrez comme « Agence nationale », puis ouvrez « Comptes ».</p>}
            <div className="mt-6 flex flex-wrap gap-2"><Link href="/connexion" className="btn btn-main">Aller à la connexion</Link><Link href="/" className="btn btn-plain">Retour au site</Link></div>
        </AuthFrame>
    );
    return (
        <AuthFrame title="Demander un compte" intro={<>Déjà un compte ? <Link href="/connexion" className="link font-bold text-ink">Se connecter</Link>. Pour signaler une panne, <a href="/signaler" className="link font-bold text-ink">aucun compte n'est nécessaire</a>.</>}>
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); f.post('/demander-un-compte', { onSuccess: () => { setSent(true); window.scrollTo(0, 0); } }); }}>
                <fieldset><legend className="mb-1 font-bold">Je suis</legend><div className="grid gap-2 sm:grid-cols-2">{roles.map((r) => (
                    <label key={r.value} className="flex cursor-pointer gap-3 rounded-xl border border-edge bg-panel p-3 has-checked:border-up has-checked:bg-up-wash has-focus-visible:outline-3 has-focus-visible:outline-info">
                        <input type="radio" name="role" className="mt-1 h-4 w-4 shrink-0 accent-[var(--up)]" checked={f.data.role === r.value} onChange={() => f.setData('role', r.value)} /><span className="leading-snug"><strong className="block">{r.label}</strong><span className="text-sm">{DOES[r.value]}</span></span>
                    </label>
                ))}</div>{f.errors.role && <p className="mt-1 text-sm font-bold text-down">{f.errors.role}</p>}</fieldset>
                <Input label="Nom complet" required maxLength={120} autoComplete="name" value={f.data.name} onChange={(e) => f.setData('name', e.target.value)} error={f.errors.name} />
                <Input label="E-mail" type="email" required autoComplete="email" value={f.data.email} onChange={(e) => f.setData('email', e.target.value)} error={f.errors.email} />
                <Input label="Téléphone" type="tel" autoComplete="tel" value={f.data.phone} onChange={(e) => f.setData('phone', e.target.value)} error={f.errors.phone} />
                {hospitals.length > 0 && <Select label="Hôpital" value={f.data.hospital_id} placeholder="Choisir votre hôpital" onChange={(v) => f.setData('hospital_id', v)} options={[...hospitals.map((h) => ({ value: String(h.id), label: h.name, hint: h.commune ? `${h.commune}, ${h.city}` : h.city })), { value: OTHER, label: 'Il n\'est pas dans la liste' }]} error={other ? undefined : f.errors.hospital_id ?? f.errors.hospital_name} />}
                {other && <Input label="Nom et ville de l'hôpital" required maxLength={120} value={f.data.hospital_name} onChange={(e) => f.setData('hospital_name', e.target.value)} error={f.errors.hospital_name} />}
                <div><label htmlFor="mot" className="mb-1 block font-bold">Un mot pour l'agence <span className="font-normal text-mute">(facultatif)</span></label><textarea id="mot" className="field min-h-20" maxLength={500} aria-describedby="mot-h" value={f.data.message} onChange={(e) => f.setData('message', e.target.value)} /><p id="mot-h" className="mt-1 text-sm text-mute">N'écrivez aucun nom de patient.</p></div>
                <button className="btn btn-main w-full" disabled={f.processing}>{f.processing ? 'Envoi…' : 'Envoyer la demande'}</button>
            </form>
        </AuthFrame>
    );
}
