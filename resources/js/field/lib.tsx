import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { fr, type Texts } from './i18n/fr';
import { ln } from './i18n/ln';
import { isOnline, outboxSnapshot, subscribeOutbox } from './outbox';

/* --- Navigation minimale : cinq écrans n'ont pas besoin d'une bibliothèque. --- */
const NAV = 'telema:nav';
export const usePath = () => useSyncExternalStore((fn) => {
    window.addEventListener(NAV, fn);
    window.addEventListener('popstate', fn);
    return () => { window.removeEventListener(NAV, fn); window.removeEventListener('popstate', fn); };
}, () => location.pathname);

export function go(path: string, replace = false) {
    history[replace ? 'replaceState' : 'pushState'](null, '', path);
    window.dispatchEvent(new Event(NAV));
    window.scrollTo(0, 0);
}

export function Link({ to, className, children, tap }: { to: string; className?: string; children: ReactNode; tap?: string }) {
    return <a href={to} data-tap={tap} className={className} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(to); }}>{children}</a>;
}

/* --- Langue du parcours public --- */
export type Lang = 'fr' | 'ln';
const LANG = 'telema:lang';
const readLang = (): Lang => { try { return localStorage.getItem('telema-lang') === 'ln' ? 'ln' : 'fr'; } catch { return 'fr'; } };
export function setLang(lang: Lang) {
    try { localStorage.setItem('telema-lang', lang); } catch { /* navigation privée */ }
    window.dispatchEvent(new Event(LANG));
}
export function useText(): { t: Texts; lang: Lang } {
    const lang = useSyncExternalStore((fn) => { window.addEventListener(LANG, fn); return () => window.removeEventListener(LANG, fn); }, readLang);
    return { t: lang === 'ln' ? ln : fr, lang };
}

export const useOutbox = () => useSyncExternalStore(subscribeOutbox, outboxSnapshot);

export const useOnline = () => useSyncExternalStore((fn) => {
    window.addEventListener('online', fn);
    window.addEventListener('offline', fn);
    return () => { window.removeEventListener('online', fn); window.removeEventListener('offline', fn); };
}, isOnline);

export function useNow(ms = 30_000) {
    const [now, set] = useState(Date.now);
    useEffect(() => { const t = setInterval(() => set(Date.now()), ms); return () => clearInterval(t); }, [ms]);
    return now;
}

export function readBoot<T>(key: string): T | null {
    const el = document.getElementById('boot');
    if (!el?.textContent) return null;
    return (JSON.parse(el.textContent) as Record<string, T>)[key] ?? null;
}
