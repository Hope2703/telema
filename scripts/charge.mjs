// Beaucoup de téléphones en même temps : chacun ouvre une machine, puis signale. À lancer sur une base de test, jamais sur une vraie.
//   node scripts/charge.mjs http://localhost:8103 300 30
// Le serveur doit accepter X-Forwarded-For (TRUSTED_PROXIES=127.0.0.1), pour que chaque téléphone ait sa propre adresse.
import { randomUUID } from 'node:crypto';

const [base = 'http://localhost:8103', phones = '300', together = '30'] = process.argv.slice(2);
if (!/^http:\/\/localhost:81\d\d$/.test(base)) { console.error('Refus : seulement un serveur de test, http://localhost:81xx.'); process.exit(1); }
const { hospitals } = await (await fetch(`${base}/demo/donnees`)).json();
const { token } = await (await fetch(`${base}/public/exemple`)).json();
const times = { ouvrir: [], signaler: [] };
const refused = {};
const call = async (kind, url, init) => { const t = performance.now(); const r = await fetch(url, init); await r.arrayBuffer(); if (r.ok) times[kind].push(performance.now() - t); else refused[r.status] = (refused[r.status] ?? 0) + 1; };
let next = 0;
const start = performance.now();
await Promise.all(Array.from({ length: Number(together) }, async () => {
    while (next < Number(phones)) {
        const n = next++;
        const headers = { Accept: 'application/json', 'X-Forwarded-For': `10.${n >> 16}.${(n >> 8) & 255}.${n & 255}` };
        await call('ouvrir', `${base}/public/machines/${token}`, { headers });
        const form = new FormData();
        for (const [k, v] of Object.entries({ uuid: randomUUID(), token, severity: 'down', symptom: 'alarm', device_id: randomUUID() })) form.set(k, v);
        await call('signaler', `${base}/public/reports`, { method: 'POST', headers, body: form });
    }
}));
const s = (performance.now() - start) / 1000;
const q = (list, p) => Math.round([...list].sort((a, b) => a - b)[Math.floor(list.length * p)] ?? 0);
console.log(`${phones} téléphones, ${together} à la fois, ${hospitals.length} hôpitaux affichés : ${s.toFixed(1)} s, ${Math.round((times.ouvrir.length + times.signaler.length) / s)} réponses par seconde`);
for (const [k, l] of Object.entries(times)) console.log(`${k} : ${l.length} réussis, la moitié sous ${q(l, 0.5)} ms, 95 % sous ${q(l, 0.95)} ms`);
console.log('Refus :', Object.keys(refused).length ? refused : 'aucun');
