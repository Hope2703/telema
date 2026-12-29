import { expect, test } from '@playwright/test';
import { as, login, reset } from './help';

test.beforeAll(async ({ browser }) => { const p = await browser.newPage(); await reset(p); await p.close(); });
test.use({ viewport: { width: 1366, height: 635 } });

test('accueil : le titre ne touche pas l\'en-tête, et les boutons sont visibles sans défiler', async ({ page }) => {
    await page.goto('/');
    const box = async (role: 'banner' | 'heading' | 'link', name?: string) => (await page.getByRole(role, name ? { name } : {}).first().boundingBox())!;
    const [header, title, cta] = [await box('banner'), await box('heading', 'Quand une machine tombe'), await box('link', 'Voir la démonstration')];
    expect(title.y).toBeGreaterThan(header.y + header.height);
    expect(cta.y + cta.height).toBeLessThan(635);
    await page.getByRole('button', { name: 'Tout le pays' }).click();
    await expect(page.getByRole('img', { name: /Carte des provinces/ })).toBeVisible();
});

test('demander un compte, être accepté par l\'agence, choisir son mot de passe, voir le guide', async ({ browser, page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Demander un compte' }).first().click();
    await page.getByRole('radio', { name: /Technicien/ }).check();
    await page.getByLabel('Nom complet').fill('Rosine Fictive');
    await page.getByLabel('E-mail').fill('rosine@exemple.test');
    await page.getByRole('combobox', { name: /Hôpital/ }).click();
    await page.getByRole('option', { name: /Démo Elonga/ }).click();
    await page.getByRole('button', { name: 'Envoyer la demande' }).click();
    await expect(page.getByRole('heading', { name: 'Demande envoyée' })).toBeVisible();

    const { page: agency, context } = await as(browser, 'agence', { viewport: { width: 1366, height: 635 } });
    await agency.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: /Comptes/ }).click();
    await agency.getByRole('button', { name: 'Accepter Rosine Fictive' }).click();
    const link = (await agency.getByText(/\/mot-de-passe\//).textContent())!;
    await context.close();

    await page.goto(new URL(link).pathname + new URL(link).search);
    await page.getByLabel('Nouveau mot de passe', { exact: true }).fill('un-mot-de-passe-fictif');
    await page.getByLabel('Encore une fois', { exact: true }).fill('un-mot-de-passe-fictif');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByRole('heading', { name: 'Se connecter' })).toBeVisible();
    await page.getByLabel('E-mail').fill('rosine@exemple.test');
    await page.getByLabel('Mot de passe', { exact: true }).fill('un-mot-de-passe-fictif');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page.getByRole('heading', { name: 'Bienvenue, Rosine' })).toBeVisible();
    await page.getByRole('button', { name: 'Aller à mes interventions' }).click();
    await expect(page.getByRole('heading', { name: 'Mes interventions' })).toBeVisible();
    await page.getByRole('button', { name: 'Mon compte' }).click();
    await page.getByRole('link', { name: 'Mon profil' }).click();
    await expect(page.getByRole('heading', { name: 'Rosine Fictive' })).toBeVisible();
});

test('on sait toujours où l\'on est, et on peut toujours revenir', async ({ page }) => {
    await login(page, 'responsable');
    await page.goto('/machines/1');
    const trail = page.getByRole('navigation', { name: 'Fil d\'Ariane' });
    await expect(trail).toContainText('Machines');
    await expect(page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Machines' })).toHaveAttribute('aria-current', 'page');
    await page.getByRole('link', { name: 'Retour aux machines' }).click();
    await expect(page).toHaveURL(/\/machines$/);
    await trail.getByRole('link', { name: 'Mon hôpital' }).click();
    await expect(page).toHaveURL(/\/hopital$/);

    await page.locator('button[aria-controls="compte"]').click();
    await page.getByRole('link', { name: 'Mon profil' }).last().click();
    await page.getByLabel('Téléphone').fill('+243 000 000 777');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByRole('status')).toContainText('Profil enregistré');
    await page.locator('button[aria-controls="compte"]').click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Se déconnecter' })).toHaveCount(0);
    await page.locator('button[aria-controls="compte"]').click();
    await page.getByRole('button', { name: 'Se déconnecter' }).click();
    await expect(page.getByRole('link', { name: 'Se connecter' }).first()).toBeVisible();
    await page.goto('/connexion');
    await page.getByRole('link', { name: 'Retour au site' }).click();
    await expect(page).toHaveURL(/\/$/);
});

test('le guide avance pas à pas, puis ne revient plus', async ({ page }) => {
    await page.goto('/connexion');
    await page.getByRole('button', { name: /^Agence/ }).click();
    const guide = page.getByRole('dialog');
    await expect(guide.getByRole('heading', { name: /Bienvenue/ })).toBeVisible();
    await guide.getByRole('button', { name: 'Suivant' }).click();
    await expect(guide.getByText('(vous)')).toBeVisible();
    for (let i = 0; i < 3; i++) await guide.getByRole('button', { name: 'Suivant' }).click();
    await guide.getByRole('button', { name: 'Commencer' }).click();
    await expect(guide).toHaveCount(0);
    await page.goto('/pannes');
    await expect(page.getByRole('heading', { name: 'Pannes', exact: true })).toBeVisible();
    await expect(guide).toHaveCount(0);
});

test('carte : Kinshasa d\'abord, puis le pays, et retour en ville par le repère', async ({ page }) => {
    await login(page, 'agence');
    const map = page.getByRole('region', { name: 'Carte des hôpitaux' });
    await expect(map.getByRole('button', { name: /en panne|tout est debout/ })).toHaveCount(6);
    await page.getByRole('button', { name: /^Tout le pays/ }).click();
    await expect(map.getByRole('button', { name: /Kinshasa ?, 6 hôpitaux/ })).toBeVisible();
    await expect(map.getByRole('button', { name: /en panne|tout est debout|ancienne/ })).toHaveCount(7);
    await map.getByRole('button', { name: /Kinshasa ?, 6 hôpitaux/ }).click();
    await expect(map.getByRole('button', { name: /Ntongo/ })).toBeVisible();
    await page.getByRole('combobox', { name: /Province/ }).click();
    await page.getByRole('option', { name: 'Tshopo' }).click();
    await expect(map.getByRole('button', { name: /en panne|tout est debout/ })).toHaveCount(1);
});

test('signaler : caméra refusée, la page explique et propose autre chose', async ({ page }) => {
    await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('refus', 'NotAllowedError')); });
    await page.goto('/signaler');
    await page.getByRole('button', { name: 'Scanner l\'étiquette' }).click();
    await expect(page.getByRole('alert')).toContainText('La caméra ne s\'ouvre pas');
    await page.getByRole('button', { name: 'Réessayer' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await page.screenshot({ path: 'test-results/camera.png', fullPage: true });
    await page.getByRole('button', { name: 'Taper le code' }).click();
    await expect(page.getByLabel('Code court')).toBeFocused();
    await page.getByRole('button', { name: 'Essayer avec une couveuse fictive' }).click();
    await expect(page.getByRole('heading', { name: 'Couveuse 1' })).toBeVisible();
    await page.getByRole('link', { name: 'Telema, accueil' }).click();
    await expect(page).toHaveURL(/\/$/);
});

test('après la déconnexion, « précédent » ne remontre rien du compte', async ({ page }) => {
    await login(page, 'agence');
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Machines' }).click();
    await expect(page.getByRole('heading', { name: 'Machines', exact: true })).toBeVisible();
    await page.locator('button[aria-controls="compte"]').click();
    await page.getByRole('button', { name: 'Se déconnecter' }).click();
    await expect(page.getByRole('link', { name: 'Se connecter' }).first()).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Se connecter' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Machines', exact: true })).toHaveCount(0);
});

test('graphiques : la souris donne le chiffre du jour, et le tableau dit la même chose', async ({ page }) => {
    await page.goto('/');
    const chart = page.getByRole('figure').filter({ hasText: 'Machines debout' });
    const svg = chart.getByRole('img');
    await svg.scrollIntoViewIfNeeded();
    const box = (await svg.boundingBox())!;
    await page.mouse.move(box.x + box.width - 12, box.y + 60);
    const shown = (await chart.locator('.pointer-events-none strong').textContent())!;
    await chart.getByText('Voir les chiffres').click();
    await expect(chart.getByRole('row').nth(1).getByRole('cell').last()).toHaveText(shown);
});

test('depuis la démonstration, un visiteur entre dans un rôle d\'un appui', async ({ page }) => {
    await page.goto('/demo');
    await page.getByRole('button', { name: /^Responsable d'hôpital/ }).click();
    await page.waitForURL('**/hopital');
    await page.getByRole('button', { name: 'Passer le guide' }).click();
    await expect(page.getByRole('heading', { name: 'Avec le temps' })).toBeVisible();
});

test('sans WebGL, la page nationale le dit et la liste des hôpitaux reste là', async ({ page }) => {
    await page.addInitScript(() => {
        const real = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) { return kind.startsWith('webgl') ? null : (real as (...a: unknown[]) => unknown).call(this, kind, ...rest); } as typeof real;
    });
    await login(page, 'agence');
    await expect(page.getByText('La carte ne peut pas s\'afficher sur cet appareil.')).toBeVisible();
    await expect(page.getByRole('heading', { name: /6 hôpitaux/ })).toBeVisible();
});
