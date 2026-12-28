// Base de test neuve, puis le même lancement que « npm run local ». Les variables viennent de playwright.config.ts.
import { spawnSync } from 'node:child_process';
import { phpEnv, readEnv, root, startCluster } from './env.mjs';

if (!process.env.DB_DATABASE?.endsWith('_e2e')) { console.error('Refus : la base de test doit finir par _e2e.'); process.exit(1); }
const e = readEnv();
startCluster(e.DB_PORT);
const CREATE = `$p = new PDO('pgsql:host='.getenv('H').';port='.getenv('P').';dbname=postgres', getenv('U'), getenv('W')); $n = getenv('DB_DATABASE');
$q = $p->prepare('select 1 from pg_database where datname = ?'); $q->execute([$n]); if (! $q->fetch()) $p->exec('create database "'.str_replace('"', '', $n).'"');`;
spawnSync('php', ['-r', CREATE], { env: { ...phpEnv(), H: e.DB_HOST, P: e.DB_PORT, U: e.DB_USERNAME, W: e.DB_PASSWORD }, stdio: 'inherit' });
for (const args of [['migrate:fresh', '--force'], ['telema:demo-reset']]) if (spawnSync('php', ['artisan', ...args], { cwd: root, env: phpEnv(), stdio: ['ignore', 'ignore', 'inherit'] }).status !== 0) process.exit(1);
await import('./local.mjs');
