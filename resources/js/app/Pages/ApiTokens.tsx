import { ago, date } from '@/shared/text';
import { Link, router, useForm } from '@inertiajs/react';
import { Check, Input, Secret } from '../ui/kit';
import { Shell } from '../ui/Shell';

type T = { id: number; name: string; abilities: string[]; last_used_at: string | null; expires_at: string | null };

export default function ApiTokens({ tokens, abilities }: { tokens: T[]; abilities: Record<string, string> }) {
    const f = useForm({ name: '', abilities: [] as string[], days: '90' });
    return (
        <Shell title="API" actions={<Link href="/api-documentation" className="btn btn-plain">Documentation</Link>}>
            <Secret label="Nouveau jeton, affiché une seule fois" />
            <div className="grid gap-10 lg:grid-cols-[1fr_22rem]">
                <section><h2 className="mb-3 text-xl">Jetons</h2>
                    <ul className="panel divide-y divide-line">{tokens.map((t) => <li key={t.id} className="flex flex-wrap items-center gap-4 px-4 py-3"><div className="min-w-0 flex-1 leading-snug"><strong>{t.name}</strong><p className="text-[0.95rem] text-mute">{t.abilities.join(', ')}</p><p className="text-sm text-mute">Utilisé : {ago(t.last_used_at)}{t.expires_at && ` · expire le ${date(t.expires_at)}`}</p></div><button className="btn btn-plain" onClick={() => { if (confirm(`Supprimer le jeton « ${t.name} » ? Les outils qui l'utilisent n'auront plus accès.`)) router.delete(`/api-jetons/${t.id}`); }}>Supprimer</button></li>)}{!tokens.length && <li className="p-5 text-mute">Aucun jeton. L'API ne répond à personne.</li>}</ul>
                </section>
                <section><h2 className="mb-3 text-xl">Créer un jeton</h2>
                    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); f.post('/api-jetons', { preserveScroll: true, onSuccess: () => f.reset() }); }}>
                        <Input label="Nom de l'outil" required maxLength={80} value={f.data.name} onChange={(e) => f.setData('name', e.target.value)} error={f.errors.name} />
                        <fieldset><legend className="font-bold">Droits, en lecture seule</legend>{Object.entries(abilities).map(([k, label]) => <Check key={k} label={label} checked={f.data.abilities.includes(k)} onChange={(on) => f.setData('abilities', on ? [...f.data.abilities, k] : f.data.abilities.filter((a) => a !== k))} />)}{f.errors.abilities && <p className="font-bold text-down">Choisissez au moins un droit.</p>}</fieldset>
                        <Input label="Valable pendant (jours)" type="number" required min={1} max={365} value={f.data.days} onChange={(e) => f.setData('days', e.target.value)} error={f.errors.days} />
                        <button className="btn btn-main w-full" disabled={f.processing}>Créer le jeton</button>
                    </form>
                </section>
            </div>
        </Shell>
    );
}
