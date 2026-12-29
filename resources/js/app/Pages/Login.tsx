import { Link, router, useForm } from '@inertiajs/react';
import { Check, Input } from '../ui/kit';
import { NavIcon } from '../ui/NavIcon';
import { PasswordInput } from '../ui/Password';
import { AuthFrame } from '../ui/Site';

type Account = { id: number; email: string; name: string; role: string; roleKey: string; place: string };
const ICON: Record<string, string> = { admin: 'settings', agency: 'map', manager: 'hospital', technician: 'wrench' };

export default function Login({ accounts, password }: { accounts: Account[]; password: string | null }) {
    const f = useForm({ email: '', password: '', remember: false });
    // Un compte par rôle suffit pour découvrir ; les autres servent à vérifier le cloisonnement entre hôpitaux.
    const order = ['agency', 'manager', 'technician', 'admin'];
    const first = accounts.filter((a, i) => accounts.findIndex((b) => b.roleKey === a.roleKey) === i).sort((a, b) => order.indexOf(a.roleKey) - order.indexOf(b.roleKey));
    const others = accounts.filter((a) => !first.includes(a));
    const enter = (id: number) => router.post('/connexion/demo', { id });
    return (
        <AuthFrame title="Se connecter" intro={<>Pas encore de compte ? <Link href="/demander-un-compte" className="link font-bold text-ink">Demander un compte</Link></>}>
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); f.post('/connexion', { onFinish: () => f.reset('password') }); }}>
                <Input label="E-mail" type="email" required autoComplete="username" value={f.data.email} onChange={(e) => f.setData('email', e.target.value)} error={f.errors.email} />
                <PasswordInput label="Mot de passe" autoComplete="current-password" value={f.data.password} onChange={(v) => f.setData('password', v)} error={f.errors.password} />
                <div className="flex flex-wrap items-center justify-between gap-x-4"><Check label="Rester connecté" checked={f.data.remember} onChange={(v) => f.setData('remember', v)} /><Link href="/mot-de-passe-oublie" className="link inline-flex min-h-11 items-center">Mot de passe oublié ?</Link></div>
                <button className="btn btn-main w-full" disabled={f.processing}>{f.processing ? 'Connexion…' : 'Se connecter'}</button>
            </form>
            {accounts.length > 0 && (
                <section aria-labelledby="essai" className="mt-5 border-t border-line pt-4">
                    <h2 id="essai" className="text-lg">Découvrir en un clic</h2>
                    <ul className="mt-2 grid grid-cols-2 gap-2">{first.map((a) => (
                        <li key={a.id}><button type="button" onClick={() => enter(a.id)} className="flex h-full min-h-14 w-full items-center gap-2.5 rounded-xl border border-edge bg-panel px-3 py-2 text-left leading-tight transition-colors duration-150 hover:border-up hover:bg-up-wash">
                            <NavIcon name={ICON[a.roleKey] ?? 'user'} className="text-up max-[24rem]:hidden" /><span className="min-w-0"><strong className="block">{a.role}</strong><span className="block text-sm text-mute">{a.place.replace('Hôpital Démo ', '')}</span></span>
                        </button></li>
                    ))}</ul>
                    <details className="mt-2"><summary className="flex min-h-11 items-center text-mute underline decoration-edge underline-offset-4">Les {others.length} autres comptes de test, et leur mot de passe</summary>
                        <p className="mt-1">Mot de passe commun : <strong className="select-all">{password}</strong></p>
                        <ul className="panel mt-2 divide-y divide-line overflow-hidden">{others.map((a) => <li key={a.id}><button type="button" onClick={() => enter(a.id)} className="block min-h-12 w-full px-4 py-2 text-left leading-tight hover:bg-up-wash"><strong className="block">{a.role}, {a.place}</strong><span className="block text-sm break-all text-mute">{a.name}, {a.email}</span></button></li>)}</ul>
                    </details>
                </section>
            )}
        </AuthFrame>
    );
}
