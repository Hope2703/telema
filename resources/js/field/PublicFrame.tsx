import { Logo } from '@/shared/Machine';
import type { ReactNode } from 'react';
import { Icon } from './icons';
import { setLang, useOnline, useText, type Lang } from './lib';

const LANGS: [Lang, string][] = [['fr', 'Français'], ['ln', 'Lingala']];

/** Cadre du parcours public : langue, consigne de sécurité toujours visible, mention de démonstration. */
export function PublicFrame({ children, emergency }: { children: ReactNode; emergency?: string | null }) {
    const { t, lang } = useText();
    const online = useOnline();
    return (
        <div className="mx-auto flex min-h-dvh max-w-lg flex-col px-4 pb-4" lang={lang === 'ln' ? 'ln' : 'fr'}>
            <header className="flex min-h-14 items-center justify-between gap-2">
                <Logo />
                <div className="flex rounded-lg border border-edge p-0.5" role="group" aria-label="Langue">
                    {LANGS.map(([k, label]) => <button key={k} type="button" lang={k} aria-pressed={lang === k} onClick={() => setLang(k)} className={`min-h-10 rounded-md px-3 text-sm font-bold transition-colors duration-150 ${lang === k ? 'bg-ink text-ground' : 'text-mute'}`}>{label}</button>)}
                </div>
            </header>
            <p className="flex gap-2.5 rounded-xl bg-down-wash p-3 text-[0.95rem] leading-snug font-bold"><Icon name="warn" className="text-down" />{t.danger}</p>
            {!online && <p role="status" className="mt-2 flex items-center gap-2 rounded-xl bg-wait-wash px-3 py-2 text-[0.95rem] font-bold text-wait"><Icon name="off" size={20} /><span>{t.offline}{emergency && <span className="font-normal text-ink"> · {t.emergency} <span className="font-bold whitespace-nowrap">{emergency}</span></span>}</span></p>}
            <main className="flex-1">{children}</main>
            <footer className="pt-8 text-center text-[0.8rem] text-mute">{t.demo}</footer>
        </div>
    );
}
