import { lazy, Suspense, useState } from 'react';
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
        <PublicFrame>
            <h1 className="mt-7 text-3xl">{t.codeTitle}</h1>
            <p className="mt-2 text-mute">{t.codeHelp}</p>
            {scanning
                ? <Suspense fallback={<div className="skeleton mt-5 aspect-square" />}><Scanner onRead={(text) => { setScanning(false); void open(text); }} onClose={() => setScanning(false)} /></Suspense>
                : <button type="button" className="btn btn-main mt-6 min-h-16 w-full text-lg" onClick={() => setScanning(true)}><Icon name="scan" />{t.scan}</button>}
            <form className="mt-8" onSubmit={(e) => { e.preventDefault(); void open(code); }}>
                <label htmlFor="code" className="mb-1 block font-bold">{t.code}</label>
                <div className="flex gap-2">
                    <input id="code" className="field font-title text-2xl font-bold tracking-[0.2em] uppercase" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={8} value={code} aria-invalid={!!error} aria-describedby={error ? 'code-error' : undefined} onChange={(e) => { setCode(e.target.value); setError(''); }} />
                    <button className="btn btn-plain">{t.open}</button>
                </div>
                {error && <p id="code-error" role="alert" className="mt-2 font-bold text-down">{error}</p>}
            </form>
        </PublicFrame>
    );
}
