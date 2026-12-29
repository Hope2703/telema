import { expect, test } from '@playwright/test';
import { as, report, reset, scan } from './help';

test.beforeAll(async ({ browser }) => { const page = await browser.newPage(); await reset(page); await page.close(); });

for (const [width, height, name] of [[360, 740, 'Moniteur 1'], [768, 1024, 'Moniteur 2'], [1440, 900, 'Moniteur 3']] as const) {
    test(`scénario 12 : parcours complet à ${width} px`, async ({ browser }) => {
        const options = { viewport: { width, height } };
        const { page: boss, context: c1 } = await as(browser, 'responsable', options);
        const path = await scan(boss, name);
        const nurse = await (await browser.newContext(options)).newPage();
        await nurse.goto(path);
        await report(nurse, 'Elle ne marche plus', 'Pas d\'image').catch(async () => report(nurse, 'Elle ne marche plus', 'Autre'));
        await nurse.getByRole('link', { name: 'Suivre la réparation' }).click();
        await expect(nurse.getByRole('status')).toHaveText('Signalée');

        await boss.goto(`/pannes?q=${encodeURIComponent(name)}`);
        await boss.getByRole('link', { name: new RegExp(name) }).click();
        await boss.getByRole('button', { name: 'Confirmer et assigner' }).click();
        await boss.getByRole('combobox', { name: /Technicien/ }).click();
        await boss.getByRole('option', { name: /Béni/ }).click();
        await boss.getByRole('button', { name: 'Assigner', exact: true }).click();

        const { page: tech, context: c2 } = await as(browser, 'technicien', options);
        await tech.getByRole('link', { name: new RegExp(name) }).click();
        await tech.getByRole('button', { name: 'Accepter l\'intervention' }).click();
        await tech.getByRole('button', { name: 'Démarrer' }).click();
        await tech.getByRole('button', { name: 'Pièce utilisée' }).click();
        await tech.getByLabel('Pièce utilisée').fill('Câble');
        await tech.getByRole('button', { name: 'Ajouter la pièce' }).click();
        await expect(tech.getByText('1 × Câble')).toBeVisible();
        await tech.getByRole('button', { name: 'Déclarer réparée' }).click();
        await tech.getByLabel('Qu\'avez-vous fait ?').fill('Câble changé');
        await tech.getByRole('button', { name: 'Déclarer réparée' }).click();

        await boss.getByRole('button', { name: 'Vérifier la remise en service' }).click();
        const save = boss.getByRole('button', { name: 'Remettre en service' });
        await expect(save).toBeDisabled();
        for (const box of await boss.getByRole('dialog').getByRole('checkbox').all()) await box.check({ force: true });
        await save.click();
        await expect(boss.getByText('Vérifiée', { exact: true }).first()).toBeVisible();
        await expect(nurse.getByRole('status')).toHaveText('Vérifiée');
        for (const p of [boss, tech, nurse]) expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
        await Promise.all([c1.close(), c2.close(), nurse.context().close()]);
    });
}

test('technicien : un formulaire ouvert pendant un enregistrement lent ne se referme pas', async ({ browser }) => {
    const { page, context } = await as(browser, 'technicien');
    // Téléphone lent : chaque écriture dans la mémoire du téléphone attend.
    await page.addInitScript(() => {
        const done = Object.getOwnPropertyDescriptor(IDBTransaction.prototype, 'oncomplete')!;
        Object.defineProperty(IDBTransaction.prototype, 'oncomplete', { ...done, set(this: IDBTransaction, f: ((e: Event) => void) | null) { done.set!.call(this, f && ((e: Event) => setTimeout(() => f.call(this, e), 700))); } });
    });
    await page.goto('/terrain');
    await page.getByRole('link', { name: /Échographe|Moniteur|Couveuse/ }).first().click();
    const place = () => page.getByRole('heading', { level: 1 }).evaluate((e) => Math.round(e.getBoundingClientRect().top + window.scrollY));
    const before = await place();
    await page.getByRole('button', { name: 'Note', exact: true }).click();
    await page.getByLabel('Note').fill('Fusible commandé');
    await page.getByRole('button', { name: 'Ajouter la note' }).click();
    await expect(page.getByText(/à envoyer|Envoi en cours/).first()).toBeVisible();
    // Annoncer un envoi ne déplace rien : sinon, l'appui suivant tombe à côté.
    expect(await place()).toBe(before);
    await page.getByRole('button', { name: 'Pièce utilisée' }).click();
    await page.waitForTimeout(1500);
    await expect(page.getByLabel('Pièce utilisée')).toBeVisible();
    await context.close();
});

test('gestion : ajouter une machine, importer un fichier faux puis juste, étiquettes, comptes', async ({ browser }) => {
    const { page, context } = await as(browser, 'responsable');
    await page.goto('/machines/ajouter');
    await page.getByLabel('Nom', { exact: true }).fill('Couveuse 9');
    await page.getByLabel('Service', { exact: true }).fill('Néonatologie');
    await page.getByLabel('Marque').fill('Mwana');
    await page.getByLabel('Modèle').fill('MW-300');
    await page.getByRole('button', { name: 'Ajouter la machine' }).click();
    await expect(page.getByRole('heading', { name: 'Couveuse 9' })).toBeVisible();

    await page.goto('/importer');
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Téléchargez le modèle CSV' }).click()]);
    const model = await (await import('node:fs/promises')).readFile((await file.path())!, 'utf8');
    const lines = model.trimEnd().split(/\r?\n/);
    const send = async (text: string) => { await page.goto('/importer'); await page.locator('input[type=file]').setInputFiles({ name: 'machines.csv', mimeType: 'text/csv', buffer: Buffer.from(text) }); await page.getByRole('button', { name: 'Contrôler le fichier' }).click(); };
    await send([...lines, lines[1]!.replace(/^[^;,]+/, 'fusée')].join('\n'));
    await expect(page.getByRole('heading', { name: /erreur.*rien n'a été ajouté/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Ajouter/ })).toHaveCount(0);
    await send(model);
    await page.getByRole('button', { name: /^Ajouter 2 machines/ }).click();
    await expect(page.getByRole('status').filter({ hasText: /machines/ }).first()).toBeVisible();

    await page.goto('/etiquettes');
    await page.getByRole('checkbox', { name: 'Tout cocher' }).check({ force: true });
    const pdf = await page.getByRole('link', { name: /Ouvrir le PDF/ }).getAttribute('href');
    const got = await context.request.get(pdf!);
    expect([got.status(), got.headers()['content-type'], (await got.body()).subarray(0, 4).toString()]).toEqual([200, 'application/pdf', '%PDF']);
    await context.close();
});

test('clavier : la liste de choix maison se pilote sans souris', async ({ browser }) => {
    const { page, context } = await as(browser, 'agence');
    await page.goto('/pannes');
    const box = page.getByRole('combobox', { name: /Type de machine/ });
    await box.focus();
    await page.keyboard.press('Enter');
    await expect(box).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.type('auto');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/type=autoclave/);
    await expect(box).toBeFocused();
    await context.close();
});
