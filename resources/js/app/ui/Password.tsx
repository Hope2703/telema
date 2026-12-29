import { useId, useState } from 'react';

type Props = { label: string; hint?: string; value: string; onChange: (v: string) => void; error?: string; autoComplete: string };

/** Champ de mot de passe qu'on peut afficher : utile sur un petit clavier. */
export function PasswordInput({ label, hint, value, onChange, error, autoComplete }: Props) {
    const id = useId();
    const [shown, setShown] = useState(false);
    return (
        <div>
            <label htmlFor={id} className="mb-1 block font-bold">{label}</label>
            {hint && <p id={`${id}-h`} className="mb-1 text-sm text-mute">{hint}</p>}
            <div className="relative">
                <input id={id} className="field pr-24" type={shown ? 'text' : 'password'} required autoComplete={autoComplete} value={value} aria-invalid={!!error} aria-describedby={[hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(' ') || undefined} onChange={(e) => onChange(e.target.value)} />
                <button type="button" aria-pressed={shown} aria-label={shown ? `Masquer : ${label}` : `Afficher : ${label}`} className="absolute inset-y-1 right-1 rounded-lg px-3 text-sm font-bold text-mute hover:text-ink" onClick={() => setShown(!shown)}>{shown ? 'Masquer' : 'Afficher'}</button>
            </div>
            {error && <p id={`${id}-e`} className="mt-1 text-sm font-bold text-down">{error}</p>}
        </div>
    );
}
