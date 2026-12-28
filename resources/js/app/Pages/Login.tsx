import { Machine, type MachineType } from '@/shared/Machine';
import { Link, router, useForm } from '@inertiajs/react';
import { Check, Input } from '../ui/kit';
import { Plain } from '../ui/Shell';

const FIGURE: Record<string, MachineType> = { agency: 'monitor', manager: 'incubator', technician: 'generator' };

export default function Login({ accounts }: { accounts: { id: number; name: string; role: string; roleKey: string; place: string }[] }) {
    const f = useForm({ email: '', password: '', remember: false });
    return (
        <Plain title="Se connecter">
            {accounts.length > 0 && (
                <section className="mb-8">
                    <h2 className="text-lg">Comptes de démonstration</h2>
                    <ul className="panel mt-2 divide-y divide-line overflow-hidden">
                        {accounts.map((a) => (
                            <li key={a.id}><button type="button" onClick={() => router.post('/connexion/demo', { id: a.id })} className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left transition-colors duration-150 hover:bg-up-wash">
                                <Machine type={FIGURE[a.roleKey] ?? 'monitor'} status="in_service" size={40} /><span><span className="block font-bold">{a.role}</span><span className="text-sm text-mute">{a.name}, {a.place}</span></span>
                            </button></li>
                        ))}
                    </ul>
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
