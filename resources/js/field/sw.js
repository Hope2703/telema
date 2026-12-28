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
