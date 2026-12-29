import { Icon } from '@/field/icons';
import { fallbackUuid } from '@/field/outbox';
import { LIVE_LABEL, useLive, xsrf } from '@/shared/live';
import { Logo } from '@/shared/Machine';
import { Head, Link, router } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Snapshot, Trends } from '../types';
import { Feed, Figures, MaxAlert, useTick } from '../ui/Board';
import { Dialog, usePageProps } from '../ui/kit';
import { TrendCharts } from '../ui/Chart';
import { MapView } from '../ui/MapView';
import { NavIcon } from '../ui/NavIcon';
import { linkOf } from './National';

type Data = Snapshot & { star?: { status: string; incident: string | null; ref: string | null } };
type Props = { initial: Snapshot; trends: Trends; accounts: Record<string, number>; definitions: Record<string, string>; machine: { token: string; code: string; name: string; hospital_id: number }; qr: string; url: string; localUrl: boolean };
type Phone = { ready: boolean; sent: string | null };
type Step = { title: string; text: string; seconds: number; run?: () => Promise<unknown> | void };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const ROLES = [
    { key: 'agency', icon: 'map', title: 'Agence nationale', text: 'La carte, les alertes et les rapports de tous les hôpitaux.' },
    { key: 'manager', icon: 'hospital', title: 'Responsable d\'hôpital', text: 'Confirmer une panne, choisir un technicien, remettre en service.' },
    { key: 'technician', icon: 'wrench', title: 'Technicien', text: 'Ses interventions, la plus urgente en premier, même sans réseau.' },
] as const;

export default function Demo({ initial, trends, accounts, definitions, machine, qr, url, localUrl }: Props) {
    const { reverb, auth } = usePageProps();
    const { data, state, refresh } = useLive<Data>('/demo/donnees', initial, 'demo', reverb);
    const s: Data = data ?? initial;
    const latest = useRef(s);
    latest.current = s;
    useTick(10_000);
    const player = useRef(fallbackUuid());
    // Les courbes se relisent quand un événement arrive, comme sur l'écran de l'agence.
    const last = s.feed[0]?.id;
    const seen = useRef(last);
    useEffect(() => { if (seen.current !== last) { seen.current = last; router.reload({ only: ['trends'] }); } }, [last]);

    const frame = useRef<HTMLIFrameElement>(null);
    const phone = useRef<Phone>({ ready: false, sent: null });
    const [round, setRound] = useState(0);
    const [offline, setOffline] = useState(false);
    const [selected, setSelected] = useState<number | null>(null);
    const [qrOpen, setQrOpen] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const [index, setIndex] = useState<number | null>(null);
    const [playing, setPlaying] = useState(false);
    const [elapsed, setElapsed] = useState(0);
    const story = useRef(0);
    const chain = useRef<Promise<unknown>>(Promise.resolve());
    const [settled, setSettled] = useState(true);

    const say = useCallback((telema: string, value: unknown) => frame.current?.contentWindow?.postMessage({ telema, value }, location.origin), []);
    useEffect(() => {
        const hear = (e: MessageEvent) => {
            if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return;
            const m = e.data as { telema?: string; state?: string };
            if (m.telema === 'ready') phone.current = { ready: true, sent: null };
            if (m.telema === 'sent') phone.current.sent = m.state ?? null;
        };
        window.addEventListener('message', hear);
        return () => window.removeEventListener('message', hear);
    }, []);
    useEffect(() => { say('offline', offline); }, [offline, say]);

    const post = async (path: string, body: object = {}) => {
        body = { ...body, player: player.current };
        const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-XSRF-TOKEN': xsrf() }, body: JSON.stringify(body) });
        if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { message?: string }).message ?? 'Le serveur ne répond pas.');
        await refresh();
    };
    const until = async (test: () => boolean, ms = 12_000) => { const end = Date.now() + ms; while (!test()) { if (Date.now() > end) throw new Error('Une étape n\'a pas abouti. Appuyez sur « Recommencer ».'); await wait(100); } };
    const reload = async () => { phone.current = { ready: false, sent: null }; setRound((n) => n + 1); await until(() => phone.current.ready); await wait(300); };
    const tap = async (value: string) => { say('tap', value); await wait(700); };

    const steps: Step[] = [
        { title: 'Une couveuse s\'arrête', text: 'Hôpital Démo Mosala. L\'infirmière scanne le QR code collé sur la machine. Aucun compte, aucune application à installer.', seconds: 9, run: async () => { setSelected(null); setOffline(false); await post('/demo/etape', { step: 'prepare' }); await reload(); } },
        { title: 'Le réseau est coupé', text: 'Dans la salle, rien ne passe. Le téléphone garde la page et le signalement marche quand même.', seconds: 8, run: () => setOffline(true) },
        { title: 'Deux appuis suffisent', text: 'Elle dit que la machine ne marche plus, puis choisit ce qu\'elle voit : elle chauffe trop.', seconds: 9, run: async () => { await tap('down'); await wait(1200); await tap('symptom:overheating'); } },
        { title: 'Le signalement attend', text: 'Il est gardé dans ce téléphone. Sur l\'écran de l\'agence, la couveuse est encore debout.', seconds: 9, run: async () => { await tap('send'); setSelected(machine.hospital_id); } },
        { title: 'Le réseau revient', text: 'L\'envoi part seul, une seule fois. La carte réagit aussitôt.', seconds: 8, run: async () => { setOffline(false); await until(() => latest.current.star?.incident != null); } },
        { title: 'C\'était la dernière debout', text: 'Telema compte les couveuses de cet hôpital : zéro en service. L\'alerte montre la plus proche, à confirmer par téléphone.', seconds: 13 },
        { title: 'Le responsable assigne', text: 'Il confirme la panne et choisit un technicien. Sur son téléphone, l\'infirmière suit la réparation.', seconds: 8, run: async () => { say('tap', 'follow'); await post('/demo/etape', { step: 'assign' }); } },
        { title: 'Le technicien intervient', text: 'Il accepte et commence. Chaque geste entre dans un journal qu\'on ne peut pas modifier.', seconds: 8, run: () => post('/demo/etape', { step: 'start' }) },
        { title: 'La couveuse est réparée', text: 'Un fusible changé. La machine reste couchée : personne ne la déclare debout sans contrôle.', seconds: 8, run: () => post('/demo/etape', { step: 'repair' }) },
        { title: 'Elle se relève', text: 'Le responsable coche les trois contrôles. L\'alerte s\'éteint, la machine est debout.', seconds: 10, run: () => post('/demo/etape', { step: 'verify' }) },
    ];

    const goTo = (i: number) => {
        const id = story.current;
        setIndex(i); setElapsed(0); setSettled(false);
        // Les étapes s'enchaînent dans l'ordre, même si le présentateur appuie vite.
        chain.current = chain.current.then(async () => { if (id === story.current) await steps[i]!.run?.(); }).then(() => { if (id === story.current) setSettled(true); }, (e: Error) => { if (id === story.current) { setError(e.message); setPlaying(false); setSettled(true); } });
    };
    const launch = () => { story.current++; setError(null); setPlaying(true); goTo(0); };
    const next = () => { if (index !== null && index < steps.length - 1) goTo(index + 1); else setPlaying(false); };
    const step = index === null ? null : steps[index]!;

    const tick = useRef(() => {});
    tick.current = () => {
        if (!step) return;
        if (elapsed >= step.seconds && settled) next();
        else setElapsed((e) => Math.min(step.seconds, e + 0.1));
    };
    useEffect(() => { if (!playing) return; const t = setInterval(() => tick.current(), 100); return () => clearInterval(t); }, [playing]);

    const reset = async () => {
        story.current++; setPlaying(false); setIndex(null); setError(null); setSelected(null); setOffline(false); setBusy(true);
        try { await post('/demo/reinitialiser'); await reload(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
    };

    const alert = s.alerts.find((a) => a.type === 'last_standing' && a.hospital.id === machine.hospital_id);
    const done = index === steps.length - 1 && !playing;
    return (
        <div className="dark min-h-dvh bg-ground text-ink"><Head title="Démonstration" />
            <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
                <div className="flex items-center gap-3"><Link href="/" aria-label="Telema, accueil"><Logo /></Link><Link href="/" className="btn btn-quiet"><Icon name="back" size={18} />Retour au site</Link></div>
                <div className="flex flex-wrap items-center gap-2"><button className="btn btn-plain" onClick={() => setQrOpen(true)}>Essayer avec mon téléphone</button>{auth?.role === 'admin' && <button className="btn btn-quiet" disabled={busy} onClick={() => void reset()}>{busy ? 'Remise à zéro…' : 'Réinitialiser'}</button>}</div>
            </header>
            <main className="mx-auto max-w-[110rem] px-4 pb-6 sm:px-6">
                <section aria-label="Histoire guidée" className="panel relative mb-4 overflow-hidden p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
                        <div className="min-w-0 flex-1 basis-80 lg:min-h-24" aria-live="polite">
                            {step ? <div key={index} className="enter"><p className="text-sm font-bold text-mute">{index! + 1} sur {steps.length}</p><h1 className="text-[clamp(1.6rem,1.2rem+1.4vw,2.4rem)]">{step.title}</h1><p className="mt-1 max-w-3xl text-lg">{step.text}</p></div>
                                : <><h1 className="text-[clamp(1.6rem,1.2rem+1.4vw,2.4rem)]">Du téléphone à la carte, en direct</h1><p className="mt-1 max-w-3xl text-lg">À gauche, le téléphone de l'infirmière. À droite, l'écran de l'agence. Les deux marchent vraiment : lancez l'histoire de 90 secondes, ou signalez une panne vous-même.</p></>}
                            {error && <p role="alert" className="mt-2 font-bold text-down">{error}</p>}
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {step ? <>
                                {done ? <button className="btn btn-main" onClick={launch}>Recommencer</button> : <><button className="btn btn-main min-w-32" onClick={() => setPlaying(!playing)}>{playing ? 'Pause' : 'Reprendre'}</button><button className="btn btn-plain" disabled={index === steps.length - 1} onClick={next}>Étape suivante</button><button className="btn btn-quiet" onClick={launch}>Recommencer</button></>}
                            </> : <button className="btn btn-main min-h-14 px-7 text-lg" onClick={launch}>Lancer l'histoire</button>}
                        </div>
                    </div>
                    {step && <div className="absolute inset-x-0 bottom-0 flex h-1 gap-0.5" aria-hidden="true">{steps.map((x, i) => <div key={i} className="h-full bg-line" style={{ flex: x.seconds }}><div className="h-full bg-up" style={{ width: `${i < index! ? 100 : i === index ? (elapsed / x.seconds) * 100 : 0}%` }} /></div>)}</div>}
                </section>

                <div className="grid gap-4 lg:grid-cols-[21.5rem_1fr]">
                    <section aria-label="Téléphone de l'infirmière" className="mx-auto w-full max-w-[21.5rem]">
                        <div className={`rounded-[2.2rem] border-[10px] border-[#26352d] bg-[#f4f7f5] transition-colors duration-300 ${offline ? 'border-wait' : ''}`}>
                            <iframe key={round} ref={frame} src={`/m/${machine.token}`} title="Page de signalement, telle que l'infirmière la voit" className="h-[40rem] w-full rounded-[1.6rem]" onLoad={() => say('offline', offline)} />
                        </div>
                        <button role="switch" aria-checked={!offline} onClick={() => setOffline(!offline)} className="btn btn-plain mt-3 w-full justify-between"><span>Réseau de ce téléphone</span><span className={`flex items-center gap-2 ${offline ? 'text-wait' : 'text-up'}`}>{offline ? 'Coupé' : 'Présent'}<span className={`relative h-6 w-11 rounded-full transition-colors duration-200 ${offline ? 'bg-edge' : 'bg-up'}`}><span className={`absolute top-1 left-1 h-4 w-4 rounded-full bg-ground transition-transform duration-200 ${offline ? '' : 'translate-x-5'}`} /></span></span></button>
                    </section>
                    <section aria-label="Écran de l'agence nationale" className="flex min-w-0 flex-col gap-4">
                        <Figures s={s} definitions={definitions} />
                        <div className="grid gap-4 xl:h-[clamp(36rem,calc(100dvh-26rem),46rem)] xl:grid-cols-[1fr_22rem]">
                            <div className="panel relative h-[30rem] overflow-hidden xl:h-auto"><MapView hospitals={s.hospitals} selected={selected} onSelect={setSelected} link={linkOf(s, selected)} province="CD-KN" dark className="h-full" /><p className="absolute top-3 left-3 rounded-md bg-ground/85 px-2 py-1 text-sm font-bold" role="status">{LIVE_LABEL[state]}</p></div>
                            <div className="flex min-h-0 flex-col gap-4">{alert && <MaxAlert key={alert.id} alert={alert} onShow={() => setSelected(machine.hospital_id)} />}<div className="panel min-h-0 flex-1 overflow-hidden"><h2 className="px-4 pt-3 text-lg">Derniers événements</h2><Feed s={s} limit={alert ? 4 : 7} /></div></div>
                        </div>
                    </section>
                </div>
                <section aria-labelledby="tendances" className="mt-10"><h2 id="tendances" className="mb-3 text-2xl">Avec le temps, à Kinshasa</h2><TrendCharts t={trends} /></section>
                <section aria-labelledby="roles" className="mt-10">
                    <h2 id="roles" className="text-2xl">Entrez dans l'application</h2><p className="mt-1 max-w-3xl text-lg">Choisissez un rôle. Vous entrez sans mot de passe, dans un hôpital fictif, avec tous les boutons.</p>
                    <ul className="mt-4 grid gap-3 md:grid-cols-3">{ROLES.filter((r) => accounts[r.key]).map((r) => <li key={r.key}><button type="button" onClick={() => router.post('/connexion/demo', { id: accounts[r.key] })} className="group flex h-full w-full items-start gap-4 rounded-xl border border-edge bg-panel p-4 text-left transition-colors duration-150 hover:border-up hover:bg-up-wash"><NavIcon name={r.icon} size={26} className="mt-0.5 text-up" /><span className="flex-1"><strong className="block font-title text-lg">{r.title}</strong><span className="text-mute">{r.text}</span></span><Icon name="next" size={20} className="mt-1 transition-transform duration-200 group-hover:translate-x-1" /></button></li>)}</ul>
                </section>
                <p className="mt-10 text-center text-sm text-mute">Démonstration non officielle, données fictives</p>
            </main>
            <Dialog open={qrOpen} onClose={() => setQrOpen(false)} title="Signalez avec votre téléphone">
                <div className="flex flex-wrap items-center gap-5"><img src={qr} alt={`QR code de ${machine.name}`} className="w-48 rounded-xl bg-[#ffffff] p-2" /><div className="min-w-0 flex-1 basis-44"><p>Scannez avec l'appareil photo. La carte bougera sur cet écran.</p><p className="mt-3 text-sm text-mute">Ou ouvrez cette adresse :</p><a href={url} target="_blank" rel="noreferrer" className="link font-bold break-all">{url}</a></div></div>
                {localUrl && <p className="mt-4 rounded-lg bg-wait-wash p-3 text-[0.95rem]"><strong className="text-wait">Adresse locale.</strong> Un téléphone ne pourra pas l'ouvrir. Lancez Telema avec l'adresse de cet ordinateur sur le Wi-Fi, comme expliqué dans le README.</p>}
            </Dialog>
        </div>
    );
}
