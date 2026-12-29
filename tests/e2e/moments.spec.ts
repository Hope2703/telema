import { expect, test } from '@playwright/test';
import { as, login, report, reset, scan } from './help';

test.beforeEach(async ({ page }) => reset(page));

test('moments 1 et 3 : le signalement fait réagir la carte aussitôt et désigne la machine la plus proche', async ({ browser, page: phone }) => {
    const { page: agency, context } = await as(browser, 'agence');
    await expect(agency.getByText('En direct', { exact: true })).toBeVisible();
    await expect(agency.getByRole('button', { name: /Mosala ?, Kinshasa : +1 en panne/ })).toBeVisible({ timeout: 15_000 });

    await phone.setViewportSize({ width: 360, height: 740 });
    await phone.goto('/');
    await phone.goto((await phone.locator('a[href^="/m/"]').getAttribute('href'))!);
    const t0 = Date.now();
    await report(phone, 'Elle ne marche plus', 'Chauffe trop');
    const started = Date.now();
    await expect(phone.getByRole('status').filter({ hasText: 'Reçu' })).toBeVisible();
    const alert = agency.getByRole('alert').filter({ hasText: 'C\'était la dernière couveuse en service de cet hôpital.' });
    await expect(alert).toBeVisible({ timeout: 4_000 });
    console.log(`Signalement complet : ${started - t0} ms ; de « Envoyer » à l'alerte nationale : ${Date.now() - started} ms`);
    await expect(alert).toContainText('Hôpital Démo Lisanga');
    await expect(alert).toContainText('À confirmer par téléphone avant tout déplacement');
    await expect(agency.getByRole('button', { name: /Mosala ?, Kinshasa : +2 en panne/ })).toBeVisible();
    await expect(agency.getByRole('link', { name: /^Alertes ?1/ })).toBeVisible();
    await alert.getByText('Pourquoi cette alerte ?').click();
    await expect(alert).toContainText('0 debout sur 2');
    await context.close();
});

test('moment 2 : sans réseau, page fermée puis rouverte, un seul envoi quand le réseau revient', async ({ browser }) => {
    const { page: boss, context: office } = await as(browser, 'responsable');
    const path = await scan(boss, 'Moniteur 1');
    const context = await browser.newContext({ viewport: { width: 360, height: 740 } });
    const phone = await context.newPage();
    await phone.goto(path);
    await phone.evaluate(async () => { await navigator.serviceWorker.ready; });
    // Le cache doit être complet avant de couper.
    await expect.poll(() => phone.evaluate(async () => (await caches.match('/coquille')) !== undefined)).toBe(true);

    await context.setOffline(true);
    await phone.reload();
    await expect(phone.getByRole('heading', { name: 'Moniteur 1' })).toBeVisible();
    await report(phone, 'Elle ne marche plus', 'Alarme');
    await expect(phone.getByRole('status').filter({ hasText: 'Enregistré sur ce téléphone' })).toBeVisible();
    await phone.close();

    const again = await context.newPage();
    await context.setOffline(false);
    await again.goto('/signaler');
    await boss.goto('/pannes?q=Moniteur+1');
    await expect(boss.locator('main ul li')).toHaveCount(1);
    await again.reload();
    await again.waitForTimeout(800);
    await boss.locator('main ul li a').first().click();
    await expect(boss.getByRole('heading', { name: '1 signalement' })).toBeVisible();
    await context.close();
    await office.close();
});

test('scénario 11 : temps réel coupé, la carte se met quand même à jour', async ({ browser, page: phone }) => {
    test.slow();
    const context = await browser.newContext();
    await context.routeWebSocket(/:809\d/, (ws) => ws.close());
    const agency = await context.newPage();
    await login(agency, 'agence');
    await expect(agency.getByText('Actualisé toutes les 15 s')).toBeVisible({ timeout: 10_000 });
    await phone.goto('/');
    await phone.goto((await phone.locator('a[href^="/m/"]').getAttribute('href'))!);
    await report(phone, 'Elle ne marche plus', 'Alarme');
    await expect(agency.getByRole('alert').filter({ hasText: 'dernière couveuse' })).toBeVisible({ timeout: 18_000 });
    await context.close();
});

test('technicien sans réseau : ses gestes attendent, puis partent dans l\'ordre', async ({ browser }) => {
    const { page, context } = await as(browser, 'technicien', { viewport: { width: 360, height: 740 } });
    await page.getByRole('link', { name: /Autoclave/ }).click();
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await context.setOffline(true);
    await page.getByRole('button', { name: 'Accepter l\'intervention' }).click();
    await page.getByRole('button', { name: 'Démarrer' }).click();
    await page.getByRole('button', { name: 'Déclarer réparée' }).click();
    await page.getByLabel('Qu\'avez-vous fait ?').fill('Joint changé');
    await page.getByRole('button', { name: 'Déclarer réparée' }).click();
    await expect(page.getByText('3 actions enregistrées sur ce téléphone')).toBeVisible();
    await context.setOffline(false);
    await expect(page.getByText('actions enregistrées sur ce téléphone')).toHaveCount(0, { timeout: 10_000 });
    await page.reload();
    await expect(page.getByText('Réparée, à vérifier').first()).toBeVisible();
    await context.close();
});

test('histoire guidée : lancer, pause, étape suivante, recommencer, réinitialiser', async ({ page }) => {
    const title = page.locator('main h1');
    await page.getByRole('button', { name: 'Lancer l\'histoire' }).click();
    await page.getByRole('button', { name: 'Pause' }).click();
    for (const step of ['Le réseau est coupé', 'Deux appuis suffisent', 'Le signalement attend', 'Le réseau revient', 'C\'était la dernière debout', 'Le responsable assigne', 'Le technicien intervient', 'La couveuse est réparée', 'Elle se relève']) {
        await page.getByRole('button', { name: 'Étape suivante' }).click();
        await expect(title).toHaveText(step);
        if (step === 'C\'était la dernière debout') await expect(page.getByRole('alert')).toContainText('Lisanga', { timeout: 20_000 });
    }
    await expect(page.frameLocator('iframe').getByRole('status').filter({ hasText: 'Vérifiée' })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByRole('img', { name: 'Couveuse 1 : En service' })).toBeVisible();
    await page.getByRole('button', { name: 'Recommencer' }).click();
    await expect(title).toHaveText('Une couveuse s\'arrête');
    await page.getByRole('button', { name: 'Réinitialiser' }).click();
    await expect(page.getByRole('button', { name: 'Lancer l\'histoire' })).toBeVisible();
    await page.getByRole('button', { name: 'Essayer avec mon téléphone' }).click();
    await expect(page.getByRole('img', { name: /QR code/ })).toBeVisible();
});
