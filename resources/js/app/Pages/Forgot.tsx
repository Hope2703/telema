import { useForm } from '@inertiajs/react';
import { Input } from '../ui/kit';
import { AuthFrame } from '../ui/Site';

export default function Forgot() {
    const f = useForm({ email: '' });
    return (
        <AuthFrame title="Mot de passe oublié" intro="Nous envoyons un lien pour choisir un nouveau mot de passe." back={['/connexion', 'Retour à la connexion']}>
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); f.post('/mot-de-passe-oublie'); }}>
                <Input label="E-mail" type="email" required autoComplete="username" value={f.data.email} onChange={(e) => f.setData('email', e.target.value)} error={f.errors.email} />
                <button className="btn btn-main w-full" disabled={f.processing}>Envoyer le lien</button>
            </form>
        </AuthFrame>
    );
}
