import '@/shared/theme.css';
import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { CodeEntry } from './CodeEntry';
import { usePath } from './lib';
import { setForcedOffline, startOutbox } from './outbox';
import { Report } from './Report';

// Chargés à part : la page de signalement reste légère.
const Terrain = lazy(() => import('./Terrain').then((m) => ({ default: m.Terrain })));
const Tracking = lazy(() => import('./Tracking').then((m) => ({ default: m.Tracking })));

function App() {
    const [, page, id = ''] = usePath().split('/');
    if (page === 'm') return <Report key={id} token={id} />;
    if (page === 'suivi') return <Suspense><Tracking key={id} code={id.toUpperCase()} /></Suspense>;
    if (page === 'terrain') return <Suspense><Terrain /></Suspense>;
    return <CodeEntry key={location.pathname} />;
}

startOutbox();

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').catch(() => {}));
    // Demande au navigateur de ne pas effacer les envois en attente quand la place manque.
    void navigator.storage?.persist?.().catch(() => {});
}

// Écran partagé de /demo : la page voisine peut couper le réseau de ce téléphone et appuyer sur ses vrais boutons.
if (window.parent !== window) {
    window.addEventListener('message', (e) => {
        if (e.origin !== location.origin || typeof e.data !== 'object' || e.data === null) return;
        const m = e.data as { telema?: string; value?: unknown };
        if (m.telema === 'offline') setForcedOffline(m.value === true);
        if (m.telema === 'tap') {
            const button = document.querySelector<HTMLElement>(`[data-tap="${CSS.escape(String(m.value))}"]`);
            button?.scrollIntoView({ block: 'center' });
            button?.animate?.([{ boxShadow: '0 0 0 0 var(--info)' }, { boxShadow: '0 0 0 8px transparent' }], 420);
            window.setTimeout(() => button?.click(), 380);
        }
    });
    window.parent.postMessage({ telema: 'ready' }, location.origin);
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
