import { defineConfig } from '@playwright/test';

// Un Telema à part : ses ports, sa base « telema_e2e ». Vos données de démonstration ne bougent pas.
// E2E=2 lance un second Telema, pour passer deux fichiers de tests en même temps.
const slot = Number(process.env.E2E ?? 1);
const [port, ws] = [8099 + slot, 8090 + slot].map(String) as [string, string];
const env = { PORT: port, DB_DATABASE: slot === 1 ? 'telema_e2e' : `telema_${slot}_e2e`, REVERB_PORT: ws, REVERB_SERVER_PORT: ws, REVERB_PUBLIC_PORT: ws, MAIL_MAILER: 'array', DEMO_MODE: 'true' };

export default defineConfig({
    testDir: 'tests/e2e',
    outputDir: `test-results/${slot}`,
    // Une seule base partagée : les scénarios passent l'un après l'autre.
    workers: 1,
    timeout: process.env.CI ? 150_000 : 60_000,
    expect: { timeout: 8_000 },
    reporter: 'list',
    // NAVIGATEUR=firefox ou webkit (le moteur de Safari) : utilisé par GitHub Actions.
    use: { browserName: (process.env.NAVIGATEUR ?? 'chromium') as 'chromium' | 'firefox' | 'webkit', baseURL: `http://localhost:${port}`, locale: 'fr-FR', timezoneId: 'Africa/Kinshasa', viewport: { width: 1440, height: 900 }, trace: 'retain-on-failure',
        // Sans fenêtre ni carte graphique, Firefox coupe WebGL. La CI lui donne un écran virtuel (xvfb) et un pilote logiciel.
        headless: process.env.NAVIGATEUR !== 'firefox', launchOptions: process.env.NAVIGATEUR === 'firefox' ? { firefoxUserPrefs: { 'webgl.force-enabled': true } } : {} },
    webServer: { command: 'node scripts/e2e-server.mjs', url: `http://localhost:${port}/up`, env, timeout: 120_000, reuseExistingServer: true },
});
