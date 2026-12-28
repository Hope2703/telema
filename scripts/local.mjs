// Lance tout Telema : site, file d'attente, tâches programmées, temps réel. Ctrl+C arrête tout.
//   npm run local               → http://localhost:8000
//   npm run local -- --reseau   → aussi pour les téléphones du même Wi-Fi
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { connect } from 'node:net';
import { networkInterfaces } from 'node:os';
import { at, phpEnv, readEnv, root, startCluster, stopCluster } from './env.mjs';

const busy = (port) => new Promise((ok) => { const s = connect(port, '127.0.0.1'); s.once('connect', () => { s.destroy(); ok(true); }); s.once('error', () => ok(false)); });

if (!existsSync(at('.env')) || !existsSync(at('public', 'build', 'manifest.json'))) { console.error('Première fois ? Lancez : composer install, npm install, npm run setup, puis npm run build'); process.exit(1); }
const file = readEnv();
const port = Number(process.env.PORT ?? new URL(file.APP_URL).port ?? 8000) || 8000;
const ws = Number(process.env.REVERB_SERVER_PORT ?? file.REVERB_SERVER_PORT ?? 8081);
const lan = process.argv.includes('--reseau');
const ip = lan && Object.values(networkInterfaces()).flat().find((n) => n?.family === 'IPv4' && !n.internal && /^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))/.test(n.address))?.address;
if (lan && !ip) { console.error('Aucun réseau Wi-Fi trouvé.'); process.exit(1); }
for (const p of [port, ws]) if (await busy(p)) { console.error(`Le port ${p} est déjà utilisé. Fermez l'autre programme, ou changez APP_URL et REVERB_* dans .env.`); process.exit(1); }

const env = { ...phpEnv(), APP_URL: ip ? `http://${ip}:${port}` : `http://localhost:${port}`, ...(ip && { REVERB_PUBLIC_HOST: ip }) };
const ours = startCluster(file.DB_PORT);
const host = ip ? '0.0.0.0' : '127.0.0.1';
const jobs = {
    // Le cache de code divise par trois le temps de réponse. S'il manque, PHP prévient et continue sans lui.
    site: ['-d', 'zend_extension=opcache', '-d', 'opcache.enable_cli=1', '-S', `${ip ? '0.0.0.0' : 'localhost'}:${port}`, '-t', at('public'), at('vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php')],
    file: ['artisan', 'queue:work', '--sleep=1', '--tries=3', '--backoff=10', '--max-time=3600'],
    horloge: ['artisan', 'schedule:work'],
    direct: ['artisan', 'reverb:start', `--host=${host}`, `--port=${ws}`],
};
const running = new Map();
let stopping = false;

function start(name) {
    // Le serveur de PHP écrit une ligne par requête : seules les erreurs sont utiles ici.
    const child = spawn('php', jobs[name], { cwd: name === 'site' ? at('public') : root, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    running.set(name, child);
    for (const out of [child.stdout, child.stderr]) out.on('data', (d) => { for (const line of String(d).split('\n')) if (/fatal|exception|failed|error/i.test(line)) console.log(`[${name}] ${line.trim()}`); });
    // La file se relance chaque heure pour rendre la mémoire ; les autres ne devraient jamais s'arrêter.
    child.on('exit', (code) => { if (stopping) return; if (code) console.log(`[${name}] arrêté (${code}), relance dans 2 s`); setTimeout(() => { if (!stopping) start(name); }, 2000); });
}
Object.keys(jobs).forEach(start);

function stop() {
    if (stopping) return;
    stopping = true;
    for (const child of running.values()) child.kill();
    if (ours) stopCluster();
    process.exit(0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
process.on('SIGHUP', stop);

console.log(`\nTelema : ${env.APP_URL}\nDémonstration : ${env.APP_URL}/demo`);
const mail = Number(file.MAIL_PORT ?? 1025);
console.log((await busy(mail)) ? 'E-mails : http://localhost:8025 (MailHog)' : 'E-mails : MailHog ne tourne pas. Démarrez-le pour les lire sur http://localhost:8025');
console.log('Ctrl+C pour arrêter.\n');
