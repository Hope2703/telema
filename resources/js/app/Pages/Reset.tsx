import { useForm } from '@inertiajs/react';
import { Input } from '../ui/kit';
import { Plain } from '../ui/Shell';

export default function Reset({ token, email }: { token: string; email: string }) {
    const f = useForm({ token, email, password: '', password_confirmation: '' });
    return (
        <Plain title="Choisir un mot de passe">
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); f.post('/mot-de-passe'); }}>
                <Input label="E-mail" type="email" required autoComplete="username" value={f.data.email} onChange={(e) => f.setData('email', e.target.value)} error={f.errors.email} />
                <Input label="Nouveau mot de passe" hint="12 caractères au moins." type="password" required minLength={12} autoComplete="new-password" value={f.data.password} onChange={(e) => f.setData('password', e.target.value)} error={f.errors.password} />
                <Input label="Encore une fois" type="password" required autoComplete="new-password" value={f.data.password_confirmation} onChange={(e) => f.setData('password_confirmation', e.target.value)} />
                <button className="btn btn-main w-full" disabled={f.processing}>Enregistrer</button>
            </form>
        </Plain>
    );
}
