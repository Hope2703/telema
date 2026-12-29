import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { login, reset, type Who } from './help';

/** Chaque page : aucune faute axe (WCAG 2.2 A et AA), aucun débordement, aucune erreur dans la console. Capture gardée pour relecture. */
const PAGES: [Who | null, string[]][] = [
    [null, ['/', '/connexion', '/demander-un-compte', '/mot-de-passe-oublie', '/signaler', '/demo', '/m', '/page-inconnue']],
    ['admin', ['/comptes', '/hopitaux', '/hopitaux/1', '/profil', '/reglages', '/api-jetons', '/api-documentation']],
    ['agence', ['/national', '/national?province=tout', '/guide', '/pannes', '/machines', '/machines/1', '/hopitaux/1', '/maintenance', '/alertes', '/rapports', '/notifications']],
    ['responsable', ['/hopital', '/profil', '/pannes/1', '/machines/ajouter', '/machines/1', '/importer', '/etiquettes']],
    ['technicien', ['/guide', '/terrain', '/terrain/panne', '/terrain/machine/1']],
];
// 1366 × 635 : un portable courant, barres du navigateur déduites. C'est là que l'ancien accueil se cassait.
const SIZES = { 360: 740, 768: 1024, 1366: 635, 1440: 900 } as const;

async function resolve(page: Page, path: string): Promise<string> {
    if (path === '/m') { await page.goto('/'); return (await page.locator('a[href^="/m/"]').getAttribute('href'))!; }
    if (path === '/pannes/1') { await page.goto('/pannes'); return (await page.locator('main ul li a').first().getAttribute('href'))!; }
    if (path === '/terrain/panne') { await page.goto('/terrain'); return (await page.locator('a[href^="/terrain/panne/"]').first().getAttribute('href'))!; }
    return path;
}

test.beforeAll(async ({ browser }) => { const p = await browser.newPage(); await reset(p); await p.close(); });
test.use({ contextOptions: { reducedMotion: 'reduce' } });

for (const [who, paths] of PAGES) for (const [width, height] of Object.entries(SIZES)) {
    test(`${who ?? 'public'} à ${width} px`, async ({ page }) => {
        await page.setViewportSize({ width: Number(width), height });
        const faults: string[] = [];
        page.on('pageerror', (e) => faults.push(`${page.url()} : ${e.message}`));
        if (who) await login(page, who);
        for (const path of paths) {
            await page.goto(await resolve(page, path));
            await expect(page.locator('h1').first()).toBeVisible();
            if (/national|demo/.test(path)) await expect(page.locator('.maplibregl-marker button').first()).toBeVisible({ timeout: 15_000 });
            await page.screenshot({ path: `test-results/vues/${who ?? 'public'}${path.replaceAll(/[/?=]/g, '_')}-${width}.png`, fullPage: path !== '/' });
            const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
            if (over > 0) faults.push(`${path} déborde de ${over} px`);
            const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
            for (const v of axe.violations) faults.push(`${path} ${v.id} : ${v.nodes.slice(0, 2).map((n) => `${n.target.join(' ')} [${(n.any[0]?.message ?? n.failureSummary ?? '').slice(0, 130)}]`).join(' | ')}`);
        }
        expect(faults).toEqual([]);
    });
}
