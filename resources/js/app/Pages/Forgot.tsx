import { Link, useForm } from '@inertiajs/react';
import { Input } from '../ui/kit';
import { Plain } from '../ui/Shell';

export default function Forgot() {
    const f = useForm({ email: '' });
    return (
        <Plain title="Mot de passe oublié">
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); f.post('/mot-de-passe-oublie'); }}>
                <p className="text-mute">Nous envoyons un lien pour choisir un nouveau mot de passe.</p>
                <Input label="E-mail" type="email" required autoComplete="username" value={f.data.email} onChange={(e) => f.setData('email', e.target.value)} error={f.errors.email} />
                <button className="btn btn-main w-full" disabled={f.processing}>Envoyer le lien</button>
                <Link href="/connexion" className="btn btn-quiet w-full">Retour à la connexion</Link>
            </form>
        </Plain>
    );
}
