import { useForm } from '@inertiajs/react';
import { Input } from '../ui/kit';
import { PasswordInput } from '../ui/Password';
import { AuthFrame } from '../ui/Site';

export default function Reset({ token, email }: { token: string; email: string }) {
    const f = useForm({ token, email, password: '', password_confirmation: '' });
    return (
        <AuthFrame title="Choisir un mot de passe" back={['/connexion', 'Retour à la connexion']}>
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); f.post('/mot-de-passe'); }}>
                <Input label="E-mail" type="email" required autoComplete="username" value={f.data.email} onChange={(e) => f.setData('email', e.target.value)} error={f.errors.email} />
                <PasswordInput label="Nouveau mot de passe" hint="12 caractères au moins." autoComplete="new-password" value={f.data.password} onChange={(v) => f.setData('password', v)} error={f.errors.password} />
                <PasswordInput label="Encore une fois" autoComplete="new-password" value={f.data.password_confirmation} onChange={(v) => f.setData('password_confirmation', v)} />
                <button className="btn btn-main w-full" disabled={f.processing}>Enregistrer</button>
            </form>
        </AuthFrame>
    );
}
