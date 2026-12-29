import { Machine, StatusTag, type MachineStatus, type MachineType } from '@/shared/Machine';
import { ago } from '@/shared/text';
import { useEffect, useRef, useState } from 'react';
import { db } from './db';
import { Icon } from './icons';
import { Link, useOnline, useOutbox, useText, readBoot, go } from './lib';
import { enqueue, fallbackUuid, request, retry } from './outbox';
import { shrink } from './photo';
import { PublicFrame } from './PublicFrame';

export type Card = {
    token: string; code: string; name: string; type: MachineType; typeLabel: string; service: string; hospital: string; status: MachineStatus; retired: boolean;
    symptoms: string[]; open: { since: string; reports: number } | null; emergency: string | null; photos?: boolean;
};
type Severity = 'down' | 'degraded';

const ANY = ['no_power', 'alarm', 'overheating', 'leak', 'broken', 'other'];

/** Identifiant de ce téléphone : évite de compter deux fois la même personne. Ne quitte jamais Telema. */
async function deviceId(): Promise<string> {
    const known = await db.get<string>('kv', 'device');
    if (known) return known;
    const id = fallbackUuid();
    await db.put('kv', id, 'device');
    return id;
}

/** La machine d'abord depuis la page, puis le serveur, puis la mémoire du téléphone. */
function useCard(token: string) {
    const [state, set] = useState<{ card: Card | null; status: 'loading' | 'ready' | 'missing' | 'unknown' }>(() => {
        const boot = readBoot<Card>('machine');
        return boot?.token === token ? { card: boot, status: 'ready' } : { card: null, status: 'loading' };
    });
    const online = useOnline();
    useEffect(() => {
        let stop = false;
        // Code court tapé sans réseau : la machine reste inconnue, le signalement part avec le code.
        if (!token) { set({ card: null, status: 'unknown' }); return; }
        void (async () => {
            const kept = await db.get<Card>('machines', token).catch(() => undefined);
            if (!stop && kept) set((s) => (s.card ? s : { card: kept, status: 'ready' }));
            try {
                const r = await request(`/public/machines/${token}`);
                if (r.status === 404) { if (!stop) set({ card: null, status: 'missing' }); return; }
                if (!r.ok) throw new Error();
                const card = (await r.json()) as Card;
                await db.put('machines', card);
                if (!stop) set({ card, status: 'ready' });
            } catch {
                if (!stop) set((s) => (s.card ? s : { card: null, status: 'unknown' }));
            }
        })();
        return () => { stop = true; };
    }, [token, online]);
    return state;
}

export function Report({ token, code }: { token?: string; code?: string }) {
    const { t, lang } = useText();
    const { card, status } = useCard(token ?? '');
    const [severity, setSeverity] = useState<Severity | null>(null);
    const [symptom, setSymptom] = useState<string | null>(null);
    const [comment, setComment] = useState('');
    const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
    const [photoError, setPhotoError] = useState(false);
    const [uuid, setUuid] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const heading = useRef<HTMLHeadingElement>(null);
    const step = uuid ? 'sent' : !severity ? 'severity' : !symptom ? 'symptom' : 'send';

    useEffect(() => { if (step !== 'severity') heading.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); }, [step]);
    useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

    if (status === 'loading' && !code) return <PublicFrame><div className="space-y-4 pt-6" aria-busy="true"><div className="skeleton mx-auto h-40 w-40" /><div className="skeleton h-8 w-2/3" /><div className="skeleton h-20" /><div className="skeleton h-20" /></div></PublicFrame>;
    if (status === 'missing') return (
        <PublicFrame><div className="pt-10"><Machine type="monitor" status="retired" size={110} ground /><h1 className="mt-5 text-2xl">{t.notFound}</h1><p className="mt-2 text-mute">{t.notFoundHelp}</p><Link to="/signaler" className="btn btn-main mt-6 w-full">{t.codeTitle}</Link></div></PublicFrame>
    );

    const type = card?.type ?? 'monitor';
    const posture: MachineStatus = severity ?? card?.status ?? 'in_service';

    const pick = async (file?: File) => {
        if (!file) return;
        try {
            const blob = await shrink(file);
            setPhoto({ blob, url: URL.createObjectURL(blob) });
            setPhotoError(false);
        } catch { setPhotoError(true); }
    };

    const submit = async () => {
        if (!severity || !symptom || busy) return;
        setBusy(true);
        const fields: Record<string, string> = { severity, symptom, locale: lang, device_id: await deviceId() };
        if (token) fields.token = token; else fields.code = code!;
        if (comment.trim()) fields.comment = comment.trim();
        setUuid(await enqueue('report', card?.name ?? code ?? t.unknownOffline, fields, photo?.blob));
        setBusy(false);
    };

    return (
        <PublicFrame emergency={card?.emergency} back={['/signaler', t.another]}>
            <section className="flex items-center gap-4 pt-3" aria-label={card?.name}>
                <Machine type={type} status={posture} size="clamp(104px, 32vw, 148px)" ground title={`${card?.typeLabel ?? ''} : ${t[`status_${posture}`]}`} />
                <div className="min-w-0">
                    {card ? <>
                        <p className="text-sm text-mute">{card.service}</p>
                        <h1 className="text-[1.6rem]">{card.name}</h1>
                        <p className="mb-2 text-sm text-mute">{card.hospital}</p>
                        {step === 'severity' && <StatusTag status={card.status} type={type} label={t[`status_${card.status}`]} />}
                    </> : <>
                        <h1 className="text-xl">{t.unknownOffline}</h1>
                        <p className="mt-1 text-sm text-mute">{t.unknownOfflineHelp}</p>
                        {code && <p className="mt-1 font-bold tracking-widest">{code}</p>}
                    </>}
                </div>
            </section>

            {card?.retired ? <p className="mt-6 rounded-xl border border-edge p-4 font-bold">{t.retired}</p> : (
                <div className="mt-5" aria-live="polite">
                    {step === 'severity' && <div className="enter" key="a">
                        {card?.open && <p className="mb-4 rounded-xl bg-wait-wash p-3 text-[0.95rem]"><strong className="text-wait">{t.openSince} {ago(card.open.since)}.</strong> {t.openHelp}</p>}
                        <h2 className="mb-3 text-xl">{t.question}</h2>
                        <div className="grid gap-3">
                            <Choice tap="down" tone="down" onClick={() => setSeverity('down')} art={<Machine type={type} status="down" size={64} />}>{t.down}</Choice>
                            <Choice tap="degraded" tone="wait" onClick={() => setSeverity('degraded')} art={<Machine type={type} status="degraded" size={64} />}>{t.degraded}</Choice>
                        </div>
                    </div>}

                    {step === 'symptom' && <div className="enter" key="b">
                        <Back onClick={() => setSeverity(null)} label={t.back} />
                        <h2 ref={heading} tabIndex={-1} className="mb-3 text-xl outline-none">{t.symptom}</h2>
                        <div className="grid grid-cols-2 gap-3">
                            {(card?.symptoms ?? ANY).map((s) => (
                                <button key={s} type="button" data-tap={`symptom:${s}`} onClick={() => setSymptom(s)} className="panel flex min-h-28 flex-col items-center justify-center gap-2 border-edge p-3 text-center font-bold transition-colors duration-150 hover:border-ink active:bg-line/60">
                                    <Icon name={s} size={38} />{t[`s_${s}` as keyof typeof t]}
                                </button>
                            ))}
                        </div>
                    </div>}

                    {step === 'send' && <div className="enter" key="c">
                        <Back onClick={() => setSymptom(null)} label={t.back} />
                        <h2 ref={heading} tabIndex={-1} className="text-xl outline-none">{t.ready}</h2>
                        <p className="mt-2 flex items-center gap-2 text-lg font-bold"><Icon name={symptom!} size={26} />{severity === 'down' ? t.down : t.degraded} · {t[`s_${symptom}` as keyof typeof t]}</p>
                        <button type="button" data-tap="send" onClick={submit} disabled={busy} className="btn btn-main mt-4 min-h-16 w-full text-xl">{t.send}</button>
                        <details className="mt-5 border-t border-line pt-1">
                            <summary className="flex min-h-12 items-center font-bold underline decoration-edge underline-offset-4">{card?.photos === false ? t.comment : t.optional}</summary>
                            <p className="mt-1 mb-3 flex gap-2 rounded-lg bg-wait-wash p-3 text-[0.95rem] font-bold text-wait"><Icon name="warn" />{t.noPatient}</p>
                            {photo && <img src={photo.url} alt="" className="mb-3 max-h-52 rounded-lg" />}
                            {card?.photos !== false && <div className="flex flex-wrap gap-2">
                                <label className="btn btn-plain focus-within:outline-3 focus-within:outline-info"><Icon name="camera" />{photo ? t.photoChange : t.photo}<input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} /></label>
                                {photo && <button type="button" className="btn btn-quiet" onClick={() => setPhoto(null)}>{t.photoRemove}</button>}
                            </div>}
                            {photoError && <p role="alert" className="mt-2 font-bold text-down">{t.photoError}</p>}
                            <label htmlFor="comment" className="mt-4 mb-1 block font-bold">{t.comment}</label>
                            <textarea id="comment" className="field" rows={3} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} />
                        </details>
                    </div>}

                    {step === 'sent' && <Sent uuid={uuid!} heading={heading} />}
                </div>
            )}
        </PublicFrame>
    );
}

function Choice({ onClick, children, art, tone, tap }: { onClick: () => void; children: string; art: React.ReactNode; tone: 'down' | 'wait'; tap: string }) {
    return (
        <button type="button" data-tap={tap} onClick={onClick} className={`flex min-h-24 w-full items-center gap-4 rounded-2xl border-2 px-4 py-3 text-left font-title text-[1.35rem] leading-tight font-bold transition-colors duration-150 ${tone === 'down' ? 'border-down bg-down-wash hover:bg-down/20' : 'border-wait bg-wait-wash hover:bg-wait/20'}`}>
            {art}<span>{children}</span>
        </button>
    );
}

const Back = ({ onClick, label }: { onClick: () => void; label: string }) => <button type="button" onClick={onClick} className="btn btn-quiet -ml-2 mb-1"><Icon name="back" size={20} />{label}</button>;

function Sent({ uuid, heading }: { uuid: string; heading: React.RefObject<HTMLHeadingElement | null> }) {
    const { t } = useText();
    const item = useOutbox().find((i) => i.uuid === uuid);
    const online = useOnline();
    const state = !item ? 'sending' : item.state === 'received' ? 'received' : item.state === 'refused' ? 'refused' : item.state === 'sending' && online ? 'sending' : 'saved';

    // La démonstration côte à côte suit ce que fait ce téléphone.
    useEffect(() => { if (window.parent !== window) window.parent.postMessage({ telema: 'sent', state, ref: item?.ref }, location.origin); }, [state, item?.ref]);

    const steps = [['saved', t.saved, 'phone'], ['sending', t.sending, 'sending'], ['received', t.received, 'check']] as const;
    const at = state === 'refused' ? 1 : steps.findIndex(([k]) => k === state);
    return (
        <div className="enter" data-state={state}>
            <h2 ref={heading} tabIndex={-1} className="text-2xl outline-none" role="status">{state === 'refused' ? t.refused : steps[at]![1]}</h2>
            <ol className="mt-4 grid grid-cols-3 gap-2">
                {steps.map(([k, label, icon], i) => {
                    const done = state !== 'refused' && (i < at || state === 'received');
                    const current = i === at && state !== 'received' && state !== 'refused';
                    return (
                        <li key={k} aria-current={i === at ? 'step' : undefined} className={`border-t-4 pt-2 text-[0.8rem] leading-tight font-bold transition-colors duration-300 ${done ? 'border-up text-up' : current ? 'border-info text-info' : 'border-line text-mute'}`}>
                            <Icon name={done ? 'check' : icon} size={22} className={`mb-1 ${k === 'sending' && current ? 'animate-bounce' : ''}`} />{label}
                        </li>
                    );
                })}
            </ol>
            {state === 'saved' && <p className="mt-5">{t.savedHelp}</p>}
            {state === 'refused' && <><p className="mt-4 text-down" role="alert">{item?.error}</p><button type="button" className="btn btn-main mt-4 w-full" onClick={() => void retry(uuid)}>{t.retry}</button></>}
            {state === 'received' && item && <div className="enter mt-5">
                <p className="text-lg">{item.outcome === 'confirmed' ? `${t.already}.` : item.outcome === 'already_yours' ? `${t.yours}.` : item.outcome === 'late' ? `${t.late}.` : t.receivedHelp}</p>
                <p className="mt-4 text-sm text-mute">{t.number}</p>
                <p className="font-title text-4xl font-extrabold tracking-wide" data-testid="ref">{item.ref}</p>
                <Link to={`/suivi/${item.ref}`} tap="follow" className="btn btn-main mt-5 w-full">{t.follow}</Link>
            </div>}
            <button type="button" className="btn btn-quiet mt-3 w-full" onClick={() => go('/signaler')}>{t.another}</button>
        </div>
    );
}
