// Outils communs aux scripts : lire .env, trouver PHP et PostgreSQL, activer les extensions qui manquent.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { delimiter, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
export const at = (...p) => join(root, ...p);
export const windows = process.platform === 'win32';

export function readEnv() {
    const text = existsSync(at('.env')) ? readFileSync(at('.env'), 'utf8') : '';
    return Object.fromEntries([...text.matchAll(/^([A-Z_]+)=(.*)$/gm)].map(([, k, v]) => [k, v.trim().replace(/^"(.*)"$/, '$1')]));
}
export function writeEnv(values) {
    let text = readFileSync(at('.env'), 'utf8');
    for (const [k, v] of Object.entries(values)) {
        const line = `${k}=${/^[\w.:/+=-]*$/.test(v) ? v : JSON.stringify(v)}`;
        text = new RegExp(`^${k}=.*$`, 'm').test(text) ? text.replace(new RegExp(`^${k}=.*$`, 'm'), () => line) : `${text}\n${line}`;
    }
    writeFileSync(at('.env'), text);
}

/** Beaucoup d'installations de PHP n'activent pas PostgreSQL. On l'active pour Telema seulement, sans toucher à php.ini. */
export function phpEnv() {
    let loaded;
    try { loaded = execFileSync('php', ['-m'], { encoding: 'utf8' }).toLowerCase().split(/\s+/); } catch { console.error('PHP 8.4 est introuvable. Installez-le et ajoutez-le au PATH.'); process.exit(1); }
    const dir = at('storage', 'app', 'php');
    mkdirSync(dir, { recursive: true });
    const missing = ['pgsql', 'pdo_pgsql', 'exif', 'gd', 'mbstring', 'fileinfo', 'openssl', 'curl'].filter((e) => !loaded.includes(e));
    writeFileSync(join(dir, 'telema.ini'), [...missing.map((e) => `extension=${e}`), 'memory_limit=512M', 'upload_max_filesize=6M', 'post_max_size=8M', ''].join('\n'));
    return { ...process.env, PHP_INI_SCAN_DIR: [process.env.PHP_INI_SCAN_DIR ?? '', dir].join(delimiter) };
}

/** Dossier des programmes PostgreSQL, ou null. */
export function pgBin() {
    const exe = windows ? '.exe' : '';
    const from = [process.env.PG_BIN, ...(process.env.PATH ?? '').split(delimiter)];
    const base = windows ? 'C:/Program Files/PostgreSQL' : '/usr/lib/postgresql';
    if (existsSync(base)) for (const v of readdirSync(base).sort((a, b) => Number(b) - Number(a))) from.push(join(base, v, 'bin'));
    return from.find((d) => d && existsSync(join(d, `pg_ctl${exe}`)) && existsSync(join(d, `initdb${exe}`))) ?? null;
}

export const cluster = at('storage', 'postgres');
/** Démarre la base privée si elle existe et ne tourne pas. Renvoie vrai si c'est nous qui l'avons démarrée. */
export function startCluster(port) {
    if (!existsSync(join(cluster, 'PG_VERSION'))) return false;
    const ctl = join(pgBin() ?? '', 'pg_ctl');
    if (spawnSync(ctl, ['-D', cluster, 'status'], { stdio: 'ignore' }).status === 0) return false;
    const r = spawnSync(ctl, ['-D', cluster, '-l', at('storage', 'logs', 'postgres.log'), '-o', `-p ${port} -c listen_addresses=127.0.0.1`, '-w', 'start'], { stdio: 'ignore' });
    if (r.status !== 0) { console.error('La base de données ne démarre pas. Voir storage/logs/postgres.log'); process.exit(1); }
    return true;
}
export const stopCluster = () => spawnSync(join(pgBin() ?? '', 'pg_ctl'), ['-D', cluster, '-m', 'fast', '-w', 'stop'], { stdio: 'ignore' });
