/* Service worker de Telema. Servi par Laravel, qui remplit la version et la liste des fichiers. */
const CACHE = 'telema-__VERSION__';
const ASSETS = __ASSETS__;
const SHELL = '/coquille';
const EXTRAS = ['/icon.svg', '/manifest.webmanifest'];
// Pages qui s'ouvrent sans réseau. Les autres écrans ont besoin du serveur.
const FIELD = /^\/(m|c|suivi|terrain)(\/|$)|^\/signaler$/;

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE).then((c) => c.addAll([SHELL, ...EXTRAS, ...ASSETS])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        for (const key of await caches.keys()) if (key.startsWith('telema-') && key !== CACHE) await caches.delete(key);
        await self.clients.claim();
    })());
});

const shell = async () => (await caches.open(CACHE)).match(SHELL);

/** Le réseau d'abord, mais pas plus de 4 secondes : au-delà, la coquille prend le relais. */
async function page(request) {
    const network = fetch(request);
    const late = new Promise((resolve) => setTimeout(resolve, 4000));
    try {
        const response = await Promise.race([network, late]);
        // Une erreur du serveur ne doit pas cacher une application qui sait marcher seule.
        if (response && response.status < 500) return response;
    } catch { /* pas de réseau */ }
    network.catch(() => {});
    return (await shell()) ?? network;
}

/**
 * Page fermée : le navigateur réveille ce programme quand le réseau revient (Chrome et Android).
 * Seuls les signalements partent d'ici : ils n'ont pas besoin de compte. L'identifiant empêche tout doublon.
 */
const base = () => new Promise((ok, no) => { const r = indexedDB.open('telema', 1); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onupgradeneeded = () => r.transaction.abort(); });
const outbox = (db, mode, work) => new Promise((ok, no) => { const tx = db.transaction('outbox', mode); const r = work(tx.objectStore('outbox')); tx.oncomplete = () => ok(r.result); tx.onabort = tx.onerror = () => no(tx.error); });

async function sendReports() {
    const db = await base();
    try {
        const waiting = (await outbox(db, 'readonly', (s) => s.getAll())).filter((i) => i.kind === 'report' && (i.state === 'queued' || i.state === 'sending'));
        for (const item of waiting) {
            const form = new FormData();
            for (const [k, v] of Object.entries(item.fields)) form.set(k, v);
            form.set('uuid', item.uuid);
            form.set('happened_at', item.createdAt);
            form.set('client_now', new Date().toISOString());
            if (item.photo) form.set('photo', new Blob([item.photo], { type: 'image/jpeg' }), 'photo.jpg');
            const response = await fetch('/public/reports', { method: 'POST', body: form, headers: { Accept: 'application/json' } });
            // Autre réponse : la page décidera, avec un message lisible. Le navigateur, lui, réessaiera plus tard.
            if (!response.ok) throw new Error(String(response.status));
            const { outcome, ref } = await response.json();
            await outbox(db, 'readwrite', (s) => s.put({ ...item, state: 'received', outcome, ref, attempts: item.attempts + 1, receivedAt: new Date().toISOString(), photo: undefined }));
        }
    } finally { db.close(); }
}

self.addEventListener('sync', (event) => {
    if (event.tag === 'telema-envoi') event.waitUntil(navigator.locks.request('telema-outbox', sendReports));
});

self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);
    if (request.method !== 'GET' || url.origin !== location.origin) return;
    if (request.mode === 'navigate') {
        if (FIELD.test(url.pathname) && !url.pathname.startsWith('/terrain/donnees')) event.respondWith(page(request));
        return;
    }
    if (url.pathname.startsWith('/build/') || EXTRAS.includes(url.pathname)) {
        event.respondWith(caches.match(request).then((hit) => hit ?? fetch(request)));
    }
});
