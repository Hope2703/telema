import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Machine } from '@/shared/Machine';
import { db } from './db';
import { Icon } from './icons';
import { go, useText } from './lib';
import { request } from './outbox';
import { PublicFrame } from './PublicFrame';
import { Report, type Card } from './Report';

const Scanner = lazy(() => import('./Scanner'));

/** Lit le jeton dans l'adresse d'une étiquette, ou le code court. */
export function parseLabel(text: string): { token?: string; code?: string } | null {
    const token = text.match(/\/m\/([A-Za-z0-9]{16,40})(?:$|[/?#])/)?.[1];
    if (token) return { token };
    const code = text.toUpperCase().replace(/[^0-9A-Z]/g, '');
    return code.length === 6 ? { code } : null;
}

export function CodeEntry() {
    const { t } = useText();
    const [code, setCode] = useState('');
    const [error, setError] = useState('');
    const [scanning, setScanning] = useState(false);
    const [offlineCode, setOfflineCode] = useState<string | null>(null);

    const [sample, setSample] = useState<{ token: string; name: string } | null>(null);
    const field = useRef<HTMLInputElement>(null);
    // N'existe qu'en mode démonstration ; ailleurs, l'adresse répond 404 et rien ne s'affiche.
    useEffect(() => { void request('/public/exemple').then(async (r) => { if (r.ok) setSample((await r.json()) as { token: string; name: string }); }).catch(() => {}); }, []);

    const open = async (text: string) => {
        const label = parseLabel(text);
        if (!label) { setError(t.codeShort); return; }
        if (label.token) { go(`/m/${label.token}`); return; }
        const known = (await db.all<Card>('machines').catch(() => [])).find((m) => m.code === label.code);
        if (known) { go(`/m/${known.token}`); return; }
        try {
            const r = await request(`/public/codes/${label.code}`);
            if (r.status === 404) { setError(t.codeWrong); return; }
            if (!r.ok) throw new Error();
            const card = (await r.json()) as Card;
            await db.put('machines', card);
            go(`/m/${card.token}`);
        } catch { setOfflineCode(label.code!); }
    };

    if (offlineCode) return <Report code={offlineCode} />;
    return (
        <PublicFrame back={['/', t.site]}>
            <h1 className="mt-7 text-3xl">{t.codeTitle}</h1>
            <p className="mt-2 text-mute">{t.codeHelp}</p>
            {scanning
                ? <Suspense fallback={<div className="skeleton mt-5 aspect-square" />}><Scanner onRead={(text) => { setScanning(false); void open(text); }} onClose={() => setScanning(false)} onType={() => { setScanning(false); field.current?.focus(); }} /></Suspense>
                : <button type="button" className="btn btn-main mt-6 min-h-16 w-full text-lg" onClick={() => setScanning(true)}><Icon name="scan" />{t.scan}</button>}
            <div className="my-6 flex items-center gap-3 text-mute" aria-hidden="true"><span className="h-px flex-1 bg-line" />{t.or}<span className="h-px flex-1 bg-line" /></div>
            <form onSubmit={(e) => { e.preventDefault(); void open(code); }}>
                <label htmlFor="code" className="block font-bold">{t.code}</label>
                <p id="code-help" className="mb-2 text-mute">{t.codeWhere}</p>
                <div className="flex gap-2">
                    <input ref={field} id="code" className="field font-title text-2xl font-bold tracking-[0.2em] uppercase" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={8} value={code} aria-invalid={!!error} aria-describedby={error ? 'code-help code-error' : 'code-help'} onChange={(e) => { setCode(e.target.value); setError(''); }} />
                    <button className="btn btn-plain">{t.open}</button>
                </div>
                {error && <p id="code-error" role="alert" className="mt-2 font-bold text-down">{error}</p>}
            </form>
            {sample && <section className="mt-8 border-t border-line pt-5"><h2 className="text-lg">{t.sample}</h2><button type="button" className="btn btn-plain mt-2 w-full" onClick={() => go(`/m/${sample.token}`)}><Machine type="incubator" status="in_service" size={34} />{t.sampleOpen}</button></section>}
        </PublicFrame>
    );
}
