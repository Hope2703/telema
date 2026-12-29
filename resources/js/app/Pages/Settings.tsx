import { useForm } from '@inertiajs/react';
import { Input } from '../ui/kit';
import { Shell } from '../ui/Shell';

type S = Record<'escalation_manager_minutes' | 'escalation_agency_minutes' | 'stale_after_days' | 'recurrence_count' | 'recurrence_days' | 'sister_count' | 'emergency_phone' | 'retention_months', string | number>;
const GROUPS: [string, string, [keyof S, string][]][] = [
    ['Pannes vitales sans réponse', 'Le délai court à partir de la réception du signalement.', [['escalation_manager_minutes', 'Prévenir le responsable après (minutes)'], ['escalation_agency_minutes', 'Prévenir l\'agence après (minutes)']]],
    ['Panne à répétition', 'Au-delà, la machine passe « à surveiller ».', [['recurrence_count', 'Nombre de pannes'], ['recurrence_days', 'Sur combien de jours']]],
    ['Vue nationale', 'Un hôpital silencieux s\'affiche en gris, jamais en vert.', [['stale_after_days', 'Donnée ancienne après (jours)'], ['sister_count', 'Machines sœurs proposées']]],
    ['Secours et conservation', 'Le numéro apparaît sur les étiquettes et sur la page sans réseau.', [['emergency_phone', 'Numéro de secours'], ['retention_months', 'Garder photos et commentaires (mois)']]],
];

export default function Settings({ settings }: { settings: S }) {
    const f = useForm<S>({ ...settings, emergency_phone: settings.emergency_phone ?? '' });
    return (
        <Shell title="Réglages">
            <form className="max-w-3xl" onSubmit={(e) => { e.preventDefault(); f.post('/reglages', { preserveScroll: true }); }}>
                {GROUPS.map(([title, hint, fields]) => (
                    <fieldset key={title} className="border-t border-line py-6 first:border-0 first:pt-0"><legend className="float-left mb-1 font-title text-xl font-bold">{title}</legend><p className="clear-both mb-4 text-mute">{hint}</p>
                        <div className="grid gap-4 sm:grid-cols-2">{fields.map(([k, label]) => <Input key={k} label={label} required={k !== 'emergency_phone'} type={k === 'emergency_phone' ? 'tel' : 'number'} min={1} value={f.data[k]} onChange={(e) => f.setData(k, e.target.value)} error={f.errors[k]} />)}</div>
                    </fieldset>
                ))}
                <button className="btn btn-main" disabled={f.processing}>Enregistrer les réglages</button>
            </form>
        </Shell>
    );
}
