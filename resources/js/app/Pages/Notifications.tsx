import { ago } from '@/shared/text';
import { router } from '@inertiajs/react';
import { Check, Empty } from '../ui/kit';
import { Shell } from '../ui/Shell';

type N = { id: string; title: string; body: string; urgent: boolean; at: string; read: boolean };

export default function Notifications({ items, prefs, phone }: { items: N[]; prefs: { notify_email: boolean; notify_sms: boolean }; phone: string | null }) {
    const save = (p: Partial<typeof prefs>) => router.post('/notifications/preferences', { ...prefs, ...p }, { preserveScroll: true });
    return (
        <Shell title="Notifications" actions={items.some((n) => !n.read) && <button className="btn btn-plain" onClick={() => router.post('/notifications/lues', {}, { preserveScroll: true })}>Tout marquer comme lu</button>}>
            <div className="grid gap-10 lg:grid-cols-[1fr_19rem]">
                <div className="panel overflow-hidden">{items.length ? <ul className="divide-y divide-line">{items.map((n) => <li key={n.id}><a href={`/notifications/${n.id}`} className={`block border-l-4 px-4 py-3 transition-colors duration-150 hover:bg-ground ${n.read ? 'border-transparent' : n.urgent ? 'border-down' : 'border-info'}`}><span className={`block ${n.read ? '' : 'font-bold'}`}>{!n.read && <span className="sr-only">Non lue : </span>}{n.title}</span><span className="block text-[0.95rem] text-mute">{n.body}</span><span className="text-sm text-mute">{ago(n.at)}</span></a></li>)}</ul> : <Empty title="Aucune notification">Les pannes et alertes qui vous concernent arriveront ici.</Empty>}</div>
                <aside><h2 className="mb-2 text-xl">Me prévenir aussi</h2><Check label="Par e-mail" checked={prefs.notify_email} onChange={(v) => save({ notify_email: v })} /><Check label="Par SMS, pour l'urgent" checked={prefs.notify_sms} onChange={(v) => save({ notify_sms: v })} /><p className="text-sm text-mute">{phone ? `Numéro : ${phone}.` : 'Aucun numéro enregistré.'} L'agence nationale gère les comptes.</p></aside>
            </div>
        </Shell>
    );
}
