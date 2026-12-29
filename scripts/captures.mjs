// Captures pour le portfolio, prises sur l'application lancée (npm run local). Remet la démonstration à zéro.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const site = process.env.SITE ?? 'http://localhost:8000';
const dir = 'docs/captures';
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
const shot = (page, name) => page.screenshot({ path: `${dir}/${name}.png` });
const open = async (width, height, scale = 1.5) => (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, locale: 'fr-FR', timezoneId: 'Africa/Kinshasa' })).newPage();
const login = async (page, role, home) => { await page.goto(`${site}/connexion`); await page.getByRole('button', { name: new RegExp(`^${role}`) }).first().click(); if (role === 'Technicien') { await page.waitForURL('**/guide'); await page.getByRole('button', { name: 'Aller à mes interventions' }).click(); } else { await page.waitForURL(`**${home}`); await page.getByRole('button', { name: 'Passer le guide' }).click(); } await page.waitForURL(`**${home}`); };

// Seul l'administrateur remet la démonstration à zéro.
const admin = await open(1440, 900);
await login(admin, 'Administrateur', '/comptes');
await admin.goto(`${site}/demo`);
await admin.getByRole('button', { name: 'Réinitialiser' }).click();
await admin.waitForTimeout(2500);
await admin.context().close();
const demo = await open(1440, 900);
await demo.goto(`${site}/demo`);
await demo.waitForTimeout(1000);
const home = await open(1440, 900);
await home.goto(site); await home.waitForTimeout(500); await shot(home, 'accueil');

const agency = await open(1440, 900);
await login(agency, 'Agence', '/national');
await agency.locator('.maplibregl-marker button').first().waitFor();

const phone = await open(390, 780, 2);
await phone.goto(`${site}/m/${await demo.locator('iframe').getAttribute('src').then((s) => s.match(/\/m\/([A-Za-z0-9]+)/)[1])}`);
await phone.getByRole('button', { name: /Elle ne marche plus/ }).waitFor();
await phone.evaluate(() => navigator.serviceWorker?.ready);
await shot(phone, 'signalement');
await phone.context().setOffline(true);
await phone.getByRole('button', { name: /Elle ne marche plus/ }).click();
await phone.getByRole('button', { name: /Chauffe trop/ }).click();
await phone.getByRole('button', { name: /Envoyer/ }).click();
await phone.waitForTimeout(1200); await shot(phone, 'hors-ligne');
await phone.context().setOffline(false);
await agency.getByText(/dernière couveuse en service/).first().waitFor({ timeout: 20_000 });
await agency.waitForTimeout(1800); await shot(agency, 'national');
await demo.waitForTimeout(500); await shot(demo, 'derniere-couveuse');
await agency.locator('#tendances').evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 90));
await agency.waitForTimeout(2200); await shot(agency, 'graphiques');

const manager = await open(1440, 900);
await login(manager, "Responsable d'hôpital", '/hopital'); await manager.waitForTimeout(800); await shot(manager, 'hopital');
const tech = await open(390, 780, 2);
await login(tech, 'Technicien', '/terrain'); await tech.waitForTimeout(1200); await shot(tech, 'technicien');
await browser.close();
