import { Machine, type MachineType } from '@/shared/Machine';
import { Link, router, useForm } from '@inertiajs/react';
import { Check, Input } from '../ui/kit';
import { Plain } from '../ui/Shell';

type Account = { id: number; email: string; name: string; role: string; roleKey: string; place: string };
const FIGURE: Record<string, MachineType> = { admin: 'autoclave', agency: 'monitor', manager: 'incubator', technician: 'generator' };

export default function Login({ accounts, password }: { accounts: Account[]; password: string | null }) {
    const f = useForm({ email: '', password: '', remember: false });
    // Un compte par rôle suffit pour découvrir ; les autres servent à vérifier le cloisonnement entre hôpitaux.
    const first = accounts.filter((a, i) => accounts.findIndex((b) => b.roleKey === a.roleKey) === i);
    const others = accounts.filter((a) => !first.includes(a));
    const row = (a: Account, main: boolean) => (
        <li key={a.id}><button type="button" onClick={() => router.post('/connexion/demo', { id: a.id })} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left transition-colors duration-150 hover:bg-up-wash">
            {main && <Machine type={FIGURE[a.roleKey] ?? 'monitor'} status="in_service" size={40} />}<span className="min-w-0"><span className="block leading-tight font-bold">{main ? a.role : `${a.role}, ${a.place}`}</span><span className="block text-sm text-mute">{a.name}{main && `, ${a.place}`}</span><span className="block text-sm break-all text-mute">{a.email}</span></span>
        </button></li>
    );
    return (
        <Plain title="Se connecter">
            {accounts.length > 0 && (
                <section className="mb-8">
                    <h2 className="text-lg">Comptes de démonstration</h2>
                    <p className="text-mute">Un clic suffit. Mot de passe commun : <strong className="text-ink">{password}</strong></p>
                    <ul className="panel mt-3 divide-y divide-line overflow-hidden">{first.map((a) => row(a, true))}</ul>
                    {others.length > 0 && <details className="mt-2"><summary className="flex min-h-12 items-center font-bold underline decoration-edge underline-offset-4">Voir les {others.length} autres comptes</summary><ul className="panel divide-y divide-line overflow-hidden">{others.map((a) => row(a, false))}</ul></details>}
                </section>
            )}
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); f.post('/connexion', { onFinish: () => f.reset('password') }); }}>
                {accounts.length > 0 && <h2 className="text-lg">Avec un mot de passe</h2>}
                <Input label="E-mail" type="email" required autoComplete="username" value={f.data.email} onChange={(e) => f.setData('email', e.target.value)} error={f.errors.email} />
                <Input label="Mot de passe" type="password" required autoComplete="current-password" value={f.data.password} onChange={(e) => f.setData('password', e.target.value)} error={f.errors.password} />
                <Check label="Rester connecté sur cet appareil" checked={f.data.remember} onChange={(v) => f.setData('remember', v)} />
                <button className="btn btn-main w-full" disabled={f.processing}>{f.processing ? 'Connexion…' : 'Se connecter'}</button>
                <Link href="/mot-de-passe-oublie" className="btn btn-quiet w-full">Mot de passe oublié</Link>
            </form>
        </Plain>
    );
}
