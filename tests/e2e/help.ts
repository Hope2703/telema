import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';

export type Who = 'admin' | 'agence' | 'responsable' | 'technicien';
const BUTTON = { admin: /^Administrateur/, agence: /^Agence/, responsable: /Mosala/, technicien: /^Technicien/ };
export const HOME = { admin: '/comptes', agence: '/national', responsable: '/hopital', technicien: '/terrain' };

export async function login(page: Page, who: Who) {
    await page.goto('/connexion');
    await page.getByRole('button', { name: BUTTON[who] }).first().click();
    // Première connexion : le guide se présente, puis laisse la place.
    await page.waitForURL(who === 'technicien' ? '**/guide' : `**${HOME[who]}`);
    if (who === 'technicien') await page.getByRole('button', { name: 'Aller à mes interventions' }).click();
    else await page.getByRole('button', { name: 'Passer le guide' }).click();
    await page.waitForURL(`**${HOME[who]}`);
    await expect(page.getByRole('dialog')).toHaveCount(0);
}
export async function as(browser: Browser, who: Who, options = {}): Promise<{ page: Page; context: BrowserContext }> {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    await login(page, who);
    return { page, context };
}
export async function reset(page: Page) {
    // Remettre à zéro est réservé à l'administrateur : on entre avec lui, puis on ressort.
    const context = await page.context().browser()!.newContext();
    const admin = await context.newPage();
    await login(admin, 'admin');
    await admin.goto('/demo');
    await admin.getByRole('button', { name: 'Réinitialiser' }).click();
    await expect(admin.getByRole('button', { name: 'Réinitialiser' })).toBeEnabled({ timeout: 20_000 });
    await context.close();
    await page.goto('/demo');
}
/** Adresse de signalement d'une machine, comme si on scannait son étiquette. */
export async function scan(page: Page, name: string): Promise<string> {
    await page.goto(`/machines?q=${encodeURIComponent(name)}`);
    await page.getByRole('link', { name: new RegExp(name) }).first().click();
    return new URL((await page.getByRole('link', { name: 'Ouvrir la page de signalement' }).getAttribute('href'))!).pathname;
}
export async function report(page: Page, severity: 'Elle ne marche plus' | 'Elle marche mal', symptom: string) {
    await page.getByRole('button', { name: severity }).click();
    await page.getByRole('button', { name: symptom }).click();
    await page.getByRole('button', { name: 'Envoyer' }).click();
}
