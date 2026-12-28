// Prépare Telema sur cet ordinateur : .env, clés, base PostgreSQL, tables et données fictives.
//   npm run setup                     → utilise la base PostgreSQL déjà installée (demande son mot de passe)
//   npm run setup -- --base-privee    → crée une base à part dans storage/postgres, sans rien demander
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { copyFileSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { at, cluster, pgBin, phpEnv, readEnv, root, startCluster, writeEnv } from './env.mjs';

const env = phpEnv();
const php = (args, more = {}) => spawnSync('php', args, { cwd: root, env, stdio: 'inherit', ...more });
const must = (r, message) => { if (r.status !== 0) { console.error(`\n${message}`); process.exit(1); } };
const secret = () => randomBytes(24).toString('hex');

if (!existsSync(at('vendor', 'autoload.php'))) { console.error('Lancez d\'abord : composer install'); process.exit(1); }
if (!existsSync(at('.env'))) { copyFileSync(at('.env.example'), at('.env')); console.log('.env créé.'); }
let e = readEnv();
if (!e.APP_KEY) must(php(['artisan', 'key:generate', '--force']), 'La clé de l\'application n\'a pas pu être créée.');
if (!e.REVERB_APP_KEY) writeEnv({ REVERB_APP_KEY: secret(), REVERB_APP_SECRET: secret() });

if (process.argv.includes('--base-privee') && !existsSync(join(cluster, 'PG_VERSION'))) {
    const bin = pgBin();
    if (!bin) { console.error('PostgreSQL est introuvable. Installez-le, ou indiquez son dossier bin dans PG_BIN.'); process.exit(1); }
    const [password, file] = [secret(), at('storage', 'app', 'pg-init')];
    writeFileSync(file, password, { mode: 0o600 });
    const r = spawnSync(join(bin, 'initdb'), ['-D', cluster, '-U', 'telema', '-E', 'UTF8', '--locale=C', '-A', 'scram-sha-256', `--pwfile=${file}`], { stdio: 'ignore' });
    rmSync(file);
    must(r, 'La base privée n\'a pas pu être créée.');
    writeEnv({ DB_HOST: '127.0.0.1', DB_PORT: '54330', DB_DATABASE: 'telema', DB_USERNAME: 'telema', DB_PASSWORD: password });
    console.log('Base privée créée dans storage/postgres.');
}
e = readEnv();
startCluster(e.DB_PORT);

// Crée la base et ses deux copies pour les tests, si elles n'existent pas. Les valeurs passent par l'environnement, jamais par la ligne de commande.
const CREATE = `try { $p = new PDO('pgsql:host='.getenv('H').';port='.getenv('P').';dbname=postgres', getenv('U'), getenv('W')); }
catch (Throwable $e) { fwrite(STDERR, $e->getMessage()); exit(2); }
foreach ([getenv('D'), getenv('D').'_test', getenv('D').'_e2e'] as $n) { $q = $p->prepare('select 1 from pg_database where datname = ?'); $q->execute([$n]);
if (! $q->fetch()) { $p->exec('create database "'.str_replace('"', '', $n).'"'); echo "Base $n créée.\\n"; } }`;
const create = (password) => php(['-r', CREATE], { stdio: ['ignore', 'inherit', 'pipe'], encoding: 'utf8', env: { ...env, H: e.DB_HOST, P: e.DB_PORT, U: e.DB_USERNAME, W: password, D: e.DB_DATABASE } });
let password = e.DB_PASSWORD ?? '';
let done = create(password);
if (done.status === 2 && process.stdin.isTTY) {
    const ask = createInterface({ input: process.stdin, output: process.stdout });
    password = await ask.question(`Mot de passe PostgreSQL de « ${e.DB_USERNAME} » (gardé dans .env, sur cet ordinateur) : `);
    ask.close();
    done = create(password);
}
if (done.status !== 0) { console.error(`\nConnexion à PostgreSQL impossible : ${done.stderr}\nVérifiez DB_* dans .env, ou lancez : npm run setup -- --base-privee`); process.exit(1); }
if (password !== e.DB_PASSWORD) writeEnv({ DB_PASSWORD: password });

must(php(['artisan', 'config:clear', '-q']), 'La configuration est illisible.');
must(php(['artisan', 'migrate', '--force']), 'Les tables n\'ont pas pu être créées.');
if (readEnv().DEMO_MODE === 'true') must(php(['artisan', 'db:seed', '--force']), 'Les données et les comptes de test n\'ont pas été créés.');
// Le site compilé : une seule commande, identique sous Windows, macOS et Linux.
if (!existsSync(at('node_modules', 'vite', 'bin', 'vite.js'))) { console.error('\nLancez : npm install, puis npm run build'); process.exit(1); }
must(spawnSync(process.execPath, [at('node_modules', 'vite', 'bin', 'vite.js'), 'build', '--logLevel', 'warn'], { cwd: root, stdio: 'inherit' }), 'Le site n\'a pas pu être compilé.');
console.log('\nPrêt. Lancez : npm run local');
