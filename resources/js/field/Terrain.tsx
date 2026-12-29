import { useLive, LIVE_LABEL, xsrf, type LiveState, type Reverb } from '@/shared/live';
import { Logo, Machine, StatusTag, type MachineStatus, type MachineType } from '@/shared/Machine';
import { ago, date, dateTime, INCIDENT_LABEL, plural, SYMPTOMS } from '@/shared/text';
import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { parseLabel } from './CodeEntry';
import { db } from './db';
import { Icon } from './icons';
import { go, Link, useNow, useOnline, useOutbox, usePath } from './lib';
import { discard, enqueue, retry, type OutboxItem } from './outbox';
import { mainAction, withPending, type FieldAction, type Intervention } from './pending';
import { shrink } from './photo';

const Scanner = lazy(() => import('./Scanner'));

type Line = { id: number; type: string; text: string; detail: string | null; actor: string; at: string; photo: string | null; ref: string | null };
type FleetMachine = {
    id: number; name: string; type: MachineType; typeLabel: string; service: string; status: MachineStatus; model: string; serial: string | null; code: string; token: string; watch: boolean; next_maintenance: string | null; retired: boolean; history: Line[];
};
type Data = { user: { name: string; hospital: string }; incidents: Intervention[]; machines: FleetMachine[]; at: string; reverb: Reverb; channel: string };

export function Terrain() {
    const path = usePath();
    const [kept, setKept] = useState<Data | null>(null);
    const [link, setLink] = useState<{ reverb: Reverb; channel: string }>({ reverb: null, channel: '' });
    const { data: fresh, state, refresh } = useLive<Data>('/terrain/donnees', null, link.channel, link.reverb);
    const outbox = useOutbox();
    const online = useOnline();
    useNow();

    useEffect(() => { void db.get<Data>('kv', 'terrain').then((d) => { if (d) setKept(d); }); void refresh(); }, [refresh]);
    useEffect(() => {
        if (!fresh) return;
        void db.put('kv', fresh, 'terrain');
        setLink((l) => (l.channel === fresh.channel ? l : { reverb: fresh.reverb, channel: fresh.channel }));
    }, [fresh]);
    // Une action vient d'être reçue : on relit la version du serveur.
    const received = outbox.filter((i) => i.kind === 'action' && i.state === 'received').length;
    useEffect(() => { if (received) void refresh(); }, [received, refresh]);

    const data = fresh ?? kept;
    const actions = useMemo(() => outbox.filter((i) => i.kind === 'action'), [outbox]);
    const incidents = useMemo(() => (data?.incidents ?? []).map((i) => withPending(i, actions, data!.at)).sort((a, b) => b.score - a.score || a.since.localeCompare(b.since)), [data, actions]);
    if (!data) return <Frame state={state}><div className="space-y-3 pt-5" aria-busy="true">{state === 'offline' ? <p>Ouvrez cette page une première fois avec du réseau. Ensuite, elle marchera sans.</p> : [1, 2, 3].map((n) => <div key={n} className="skeleton h-28" />)}</div></Frame>;

    const [, , page, id] = path.split('/');
    const incident = page === 'panne' ? incidents.find((i) => i.ref === id) : undefined;
    const machine = page === 'machine' ? data.machines.find((m) => String(m.id) === id) : incident ? data.machines.find((m) => m.id === incident.machine_id) : undefined;
    const shown: LiveState = online ? state : 'offline';

    return (
        <Frame state={shown} at={data.at} waiting={actions.filter((i) => i.state !== 'received' && i.state !== 'refused')} back={!!page} name={data.user.name} place={data.user.hospital}>
            <Envois items={actions} />
            {page === 'panne' && !incident && <Empty title="Cette panne n'est plus dans votre liste">Elle est close, confiée à quelqu'un d'autre ou pas encore confirmée par le responsable.</Empty>}
            {incident && machine && <InterventionView key={incident.ref} i={incident} m={machine} pending={actions.filter((a) => a.fields.ref === incident.ref)} />}
            {page === 'machine' && (machine ? <MachineView m={machine} /> : <Empty title="Machine inconnue">Elle n'est pas dans votre hôpital.</Empty>)}
            {page === 'scanner' && <ScanView machines={data.machines} incidents={incidents} />}
            {!page && <List incidents={incidents} machines={data.machines} hospital={data.user.hospital} />}
        </Frame>
    );
}

function Frame({ children, state, at, waiting = [], back, name, place }: { children: ReactNode; state: LiveState; at?: string; waiting?: OutboxItem[]; back?: boolean; name?: string; place?: string }) {
    const [menu, setMenu] = useState(false);
    const logout = async () => {
        // Rien du compte ne reste lisible sur un téléphone partagé.
        await db.remove('kv', 'terrain');
        await fetch('/deconnexion', { method: 'POST', headers: { 'X-XSRF-TOKEN': xsrf() } });
        location.href = '/connexion';
    };
    return (
        <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-4 pb-6">
            <header className="flex min-h-16 items-center justify-between gap-2 border-b border-line">
                {back ? <Link to="/terrain" className="btn btn-quiet -ml-2"><Icon name="back" size={20} />Mes interventions</Link> : <Logo />}
                <div className="flex items-center">
                    <button type="button" className="btn px-2" aria-expanded={menu} aria-controls="compte" aria-label="Mon compte" onClick={() => setMenu(!menu)}><span className="grid h-9 w-9 place-items-center rounded-full bg-up text-on"><Icon name="user" size={22} /></span></button>
                    <a href="/notifications" className="btn px-3" aria-label="Notifications"><Icon name="bell" /></a>
                    <Link to="/terrain/scanner" className="btn btn-plain px-3"><Icon name="scan" size={22} /><span className="max-[25rem]:sr-only">Scanner</span></Link>
                </div>
            </header>
            {menu && <div id="compte" className="enter panel mt-2 p-2">{name && <p className="border-b border-line px-3 pt-1 pb-2"><strong>{name}</strong><span className="block text-sm text-mute">Technicien{place && `, ${place}`}</span></p>}<ul>{[['/profil', 'Mon profil'], ['/guide', 'Qui fait quoi : le guide'], ['/', 'Retour au site']].map(([href, label]) => <li key={href}><a href={href} className="flex min-h-12 items-center rounded-lg px-3 hover:bg-ground">{label}</a></li>)}<li className="border-t border-line"><button type="button" className="flex min-h-12 w-full items-center px-3" onClick={() => void logout()}>Se déconnecter</button></li></ul></div>}
            {/* Les envois s'annoncent sur cette ligne, déjà là : un bandeau qui apparaît ferait bouger les boutons sous le doigt. */}
            <div className="mt-2 flex h-6 items-center justify-between gap-3 text-sm whitespace-nowrap">
            <p className={`flex min-w-0 items-center gap-1.5 overflow-hidden ${state === 'offline' ? 'font-bold text-wait' : 'text-mute'}`} role="status">{state === 'offline' && <Icon name="off" size={18} />}{LIVE_LABEL[state]}{at && state !== 'live' && !waiting.length && ` · lu ${ago(at)}`}</p>
            {waiting.length > 0 && <p className="flex items-center gap-1.5 font-bold text-info"><Icon name="phone" size={18} />{waiting.some((i) => i.state === 'sending') ? 'Envoi en cours' : `${waiting.length} à envoyer`}</p>}
            </div>
            <main className="flex-1">{children}</main>
            <footer className="mt-10 border-t border-line pt-3 text-center text-sm text-mute">Démonstration non officielle, données fictives</footer>
        </div>
    );
}

const Empty = ({ title, children }: { title: string; children: ReactNode }) => <div className="py-10"><Machine type="monitor" status="in_service" size={96} ground /><h2 className="mt-4 text-xl">{title}</h2><p className="mt-1 text-mute">{children}</p></div>;

const NAMES: Record<string, string> = { accept: 'Accepter', start: 'Démarrer', wait_part: 'Attendre une pièce', repair: 'Déclarer réparée', note: 'Note', part: 'Pièce', photo: 'Photo' };

function Envois({ items }: { items: OutboxItem[] }) {
    const signin = items.some((i) => i.state === 'signin');
    const attention = items.filter((i) => i.state === 'refused' || (i.state === 'received' && i.outcome === 'conflict'));
    if (!signin && !attention.length) return null;
    return (
        <section className="mt-3 rounded-xl bg-info-wash p-3 text-[0.95rem]" aria-label="Envois">
            {signin && <p>Votre session a expiré. <a className="link font-bold" href="/connexion">Reconnectez-vous</a> : l'envoi reprendra, rien n'est perdu.</p>}
            {attention.map((i) => (
                <div key={i.uuid} className="mt-2 border-t border-line pt-2">
                    <p><strong>{NAMES[i.fields.action ?? ''] ?? i.title}, {i.title}.</strong> {i.outcome === 'conflict' ? 'Reçu, mais la panne avait changé entre-temps. Les deux versions sont gardées, le responsable va trancher.' : i.error}</p>
                    <div className="flex gap-2">
                        {i.state === 'refused' && <button className="btn btn-quiet" onClick={() => void retry(i.uuid)}>Réessayer</button>}
                        <button className="btn btn-quiet" onClick={() => void discard(i.uuid)}>{i.state === 'refused' ? 'Abandonner cette action' : 'Compris'}</button>
                    </div>
                </div>
            ))}
        </section>
    );
}

function List({ incidents, machines, hospital }: { incidents: Intervention[]; machines: FleetMachine[]; hospital: string }) {
    const active = incidents.filter((i) => i.status !== 'repaired');
    const done = incidents.filter((i) => i.status === 'repaired');
    const row = (i: Intervention) => {
        const m = machines.find((x) => x.id === i.machine_id);
        return m && (
            <li key={i.ref} className="enter border-b border-line last:border-0">
                <Link to={`/terrain/panne/${i.ref}`} className="flex items-center gap-4 py-4">
                    <Machine type={m.type} status={m.status} size={72} ground />
                    <span className="min-w-0 flex-1">
                        <span className="block font-title text-lg leading-tight font-bold">{m.name}</span>
                        <span className="block text-[0.95rem] text-mute">{m.service} · {SYMPTOMS[i.symptom]}</span>
                        <span className={`mt-1 block text-[0.95rem] font-bold ${i.score >= 80 ? 'text-down' : i.score >= 50 ? 'text-ink' : 'text-mute'}`}>{i.reason}</span>
                        <span className="block text-sm text-mute">{i.mine ? (i.status === 'assigned' && !i.accepted ? 'À accepter' : INCIDENT_LABEL[i.status]) : 'Libre, à prendre'} · {ago(i.since)}</span>
                    </span>
                    <Icon name="next" className="text-mute" />
                </Link>
            </li>
        );
    };
    return (
        <>
            <h1 className="mt-4 text-3xl">Mes interventions</h1>
            <p className="text-mute">{hospital} · la plus urgente en premier</p>
            {active.length ? <ul className="mt-2">{active.map(row)}</ul> : <Empty title="Rien à réparer">Toutes vos interventions sont terminées.</Empty>}
            {done.length > 0 && <><h2 className="mt-6 text-xl">En attente de vérification</h2><ul>{done.map(row)}</ul></>}
        </>
    );
}

function InterventionView({ i, m, pending }: { i: Intervention; m: FleetMachine; pending: OutboxItem[] }) {
    const [form, setForm] = useState<'wait_part' | 'repair' | 'note' | 'part' | null>(null);
    const [error, setError] = useState('');
    const main = mainAction(i);
    const send = async (action: FieldAction, extra: Record<string, string> = {}, photo?: Blob) => {
        await enqueue('action', m.name, { ref: i.ref, action, base_version: String(i.version), ...extra }, photo);
        // On ne ferme que le formulaire envoyé : la personne a pu en ouvrir un autre pendant l'enregistrement.
        setForm((open) => (open === form ? null : open));
    };
    const photo = async (file?: File) => {
        if (!file) return;
        try { await send('photo', {}, await shrink(file)); setError(''); } catch { setError('Cette photo ne peut pas être lue.'); }
    };
    const working = i.status === 'in_progress' || i.status === 'waiting_part' || (i.status === 'assigned' && i.accepted);
    return (
        <article>
            <div className="mt-4 flex items-center gap-4">
                <Machine type={m.type} status={m.status} size={124} ground title={m.name} />
                <div className="min-w-0"><h1 className="text-2xl">{m.name}</h1><p className="text-mute">{m.service}</p><p className="mt-1 font-bold">{INCIDENT_LABEL[i.status]}</p><p className="text-sm text-mute">Suivi {i.ref}</p></div>
            </div>
            <p className={`mt-4 font-bold ${i.score >= 80 ? 'text-down' : ''}`}>{i.reason}</p>
            <p>{i.severity === 'down' ? 'Ne marche plus' : 'Marche mal'}, {SYMPTOMS[i.symptom]?.toLowerCase()} · signalée {ago(i.since)} par {plural(i.reports, 'personne')}</p>
            {i.comments.map((c, n) => <blockquote key={n} className="mt-2 border-l-4 border-line pl-3">{c}</blockquote>)}
            {i.alerts.map((a) => <p key={a.type} className={`mt-3 rounded-xl p-3 ${a.type === 'last_standing' ? 'bg-down-wash' : 'bg-info-wash'}`}><strong>{a.label}.</strong> {a.message}</p>)}

            {main && form !== 'repair' && <button className="btn btn-main mt-5 min-h-14 w-full text-lg" onClick={() => (main.action === 'repair' ? setForm('repair') : void send(main.action))}>{main.label}</button>}
            {form === 'repair' && <TextForm label="Qu'avez-vous fait ?" hint="Le responsable vérifiera avant la remise en service." button="Déclarer réparée" onCancel={() => setForm(null)} onSend={(note) => void send('repair', note ? { note } : {})} />}
            {i.status === 'repaired' && <p className="mt-5 rounded-xl bg-up-wash p-3">Votre travail est fini. La machine se relèvera quand le responsable aura fait les contrôles.</p>}

            {working && form !== 'repair' && <>
                <div className="mt-3 grid grid-cols-2 gap-2">
                    {i.status === 'in_progress' && <button className="btn btn-plain" onClick={() => setForm('wait_part')}><Icon name="clock" size={20} />Attendre une pièce</button>}
                    <button className="btn btn-plain" onClick={() => setForm('part')}><Icon name="part" size={20} />Pièce utilisée</button>
                    <button className="btn btn-plain" onClick={() => setForm('note')}><Icon name="note" size={20} />Note</button>
                    {i.can_photo !== false && <label className="btn btn-plain focus-within:outline-3 focus-within:outline-info"><Icon name="camera" size={20} />Photo<input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => void photo(e.target.files?.[0])} /></label>}
                </div>
                <p className="mt-2 text-sm text-mute">{i.can_photo !== false && 'Ne photographiez aucun patient. '}N'écrivez aucun nom de patient.</p>
            </>}
            {error && <p role="alert" className="mt-2 font-bold text-down">{error}</p>}
            {form === 'wait_part' && <TextForm label="Quelle pièce attendez-vous ?" button="Mettre en attente" required onCancel={() => setForm(null)} onSend={(note) => void send('wait_part', { note })} />}
            {form === 'note' && <TextForm label="Note" button="Ajouter la note" required onCancel={() => setForm(null)} onSend={(note) => void send('note', { note })} />}
            {form === 'part' && <PartForm onCancel={() => setForm(null)} onSend={(part_name, part_quantity) => void send('part', { part_name, part_quantity })} />}

            {pending.some((p) => p.state !== 'received') && <ul className="mt-4 text-sm">{pending.filter((p) => p.state !== 'received').map((p) => <li key={p.uuid} className="flex items-center gap-2 py-1"><Icon name={p.state === 'sending' ? 'sending' : 'phone'} size={18} />{NAMES[p.fields.action ?? '']} : {p.state === 'sending' ? 'Envoi en cours' : p.state === 'refused' ? 'Refusé' : 'Enregistré sur ce téléphone'}</li>)}</ul>}
            {i.parts.length > 0 && <><h2 className="mt-7 text-lg">Pièces utilisées</h2><ul>{i.parts.map((p, n) => <li key={n}>{p.quantity} × {p.name}</li>)}</ul></>}
            {i.photos.length > 0 && <><h2 className="mt-7 text-lg">Photos du signalement</h2><div className="mt-2 flex gap-2 overflow-x-auto">{i.photos.map((p) => <a key={p} href={`/photos/${p}`}><img src={`/photos/${p}`} alt="Photo jointe au signalement" className="h-32 rounded-lg" loading="lazy" /></a>)}</div></>}
            <History m={m} />
        </article>
    );
}

function TextForm({ label, hint, button, required, onSend, onCancel }: { label: string; hint?: string; button: string; required?: boolean; onSend: (text: string) => void; onCancel: () => void }) {
    const [text, setText] = useState('');
    return (
        <form className="enter panel mt-4 p-4" onSubmit={(e) => { e.preventDefault(); onSend(text.trim()); }}>
            <label htmlFor="tf" className="block font-bold">{label}</label>
            {hint && <p id="tf-hint" className="text-sm text-mute">{hint}</p>}
            <textarea id="tf" autoFocus className="field mt-2" rows={3} maxLength={1000} required={required} aria-describedby={hint ? 'tf-hint' : undefined} value={text} onChange={(e) => setText(e.target.value)} />
            <div className="mt-3 flex flex-wrap gap-2"><button className="btn btn-main">{button}</button><button type="button" className="btn btn-quiet" onClick={onCancel}>Annuler</button></div>
        </form>
    );
}

function PartForm({ onSend, onCancel }: { onSend: (name: string, quantity: string) => void; onCancel: () => void }) {
    const [name, setName] = useState('');
    const [quantity, setQuantity] = useState(1);
    return (
        <form className="enter panel mt-4 p-4" onSubmit={(e) => { e.preventDefault(); onSend(name.trim(), String(quantity)); }}>
            <label htmlFor="pn" className="block font-bold">Pièce utilisée</label>
            <input id="pn" autoFocus required maxLength={120} className="field mt-1" value={name} onChange={(e) => setName(e.target.value)} />
            <p id="pq" className="mt-3 font-bold">Quantité</p>
            <div className="mt-1 flex items-center gap-3" role="group" aria-labelledby="pq">
                <button type="button" className="btn btn-plain w-12 text-xl" aria-label="Moins" disabled={quantity <= 1} onClick={() => setQuantity(quantity - 1)}>−</button>
                <output className="w-8 text-center text-xl font-bold">{quantity}</output>
                <button type="button" className="btn btn-plain w-12 text-xl" aria-label="Plus" onClick={() => setQuantity(Math.min(999, quantity + 1))}>+</button>
            </div>
            <div className="mt-4 flex flex-wrap gap-2"><button className="btn btn-main">Ajouter la pièce</button><button type="button" className="btn btn-quiet" onClick={onCancel}>Annuler</button></div>
        </form>
    );
}

function History({ m }: { m: FleetMachine }) {
    const [all, setAll] = useState(false);
    const lines = all ? m.history : m.history.slice(0, 6);
    return (
        <section className="mt-8">
            <h2 className="text-xl">Histoire de la machine</h2>
            <p className="text-[0.95rem] text-mute">{m.model}{m.serial && ` · série ${m.serial}`} · code {m.code}{m.next_maintenance && ` · maintenance le ${date(m.next_maintenance)}`}</p>
            {m.watch && <p className="mt-2 font-bold text-wait">À surveiller : pannes à répétition</p>}
            <ol className="mt-3 border-l-2 border-line">
                {lines.map((l) => <li key={l.id} className="relative pb-4 pl-5"><span className="absolute top-2 -left-[6px] h-2.5 w-2.5 rounded-full bg-edge" /><p>{l.text}</p>{l.detail && <p className="text-[0.95rem] text-mute">{l.detail}</p>}<p className="text-sm text-mute">{l.actor}, <time dateTime={l.at} title={dateTime(l.at)}>{ago(l.at)}</time></p></li>)}
            </ol>
            {m.history.length > 6 && <button className="btn btn-quiet" onClick={() => setAll(!all)}>{all ? 'Montrer moins' : `Montrer les ${m.history.length} lignes`}</button>}
        </section>
    );
}

function MachineView({ m }: { m: FleetMachine }) {
    return (
        <article>
            <div className="mt-4 flex items-center gap-4"><Machine type={m.type} status={m.status} size={124} ground title={m.name} /><div><h1 className="text-2xl">{m.name}</h1><p className="mb-1 text-mute">{m.service}</p><StatusTag status={m.status} type={m.type} /></div></div>
            {!m.retired && <a className="btn btn-plain mt-5 w-full" href={`/m/${m.token}`}>Signaler une panne sur cette machine</a>}
            <History m={m} />
        </article>
    );
}

function ScanView({ machines, incidents }: { machines: FleetMachine[]; incidents: Intervention[] }) {
    const [code, setCode] = useState('');
    const [error, setError] = useState('');
    const [camera, setCamera] = useState(true);
    const open = (text: string) => {
        const label = parseLabel(text);
        const m = label && machines.find((x) => x.token === label.token || x.code === label.code);
        if (!m) { setError('Cette étiquette n\'est pas celle d\'une machine de votre hôpital.'); setCamera(false); return; }
        const i = incidents.find((x) => x.machine_id === m.id);
        go(i ? `/terrain/panne/${i.ref}` : `/terrain/machine/${m.id}`, true);
    };
    return (
        <>
            <h1 className="mt-4 text-2xl">Scanner une machine</h1>
            {error && <p role="alert" className="mt-3 rounded-xl bg-down-wash p-3 font-bold">{error}</p>}
            {camera ? <Suspense fallback={<div className="skeleton mt-5 aspect-square" />}><Scanner onRead={open} onClose={() => setCamera(false)} /></Suspense> : <button className="btn btn-main mt-4 w-full" onClick={() => { setError(''); setCamera(true); }}><Icon name="scan" />Ouvrir la caméra</button>}
            <form className="mt-5" onSubmit={(e) => { e.preventDefault(); open(code); }}>
                <label htmlFor="tc" className="block font-bold">Ou tapez le code court</label>
                <div className="mt-1 flex gap-2"><input id="tc" className="field font-title text-xl font-bold tracking-[0.2em] uppercase" maxLength={8} autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} /><button className="btn btn-plain">Ouvrir</button></div>
            </form>
        </>
    );
}
