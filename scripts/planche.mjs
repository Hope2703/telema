// Planche de contact : met plusieurs captures côte à côte pour les relire d'un coup d'œil.
// node scripts/planche.mjs sortie.png largeur capture1 capture2 …
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
const [, , out, w, ...names] = process.argv;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: (Number(w) + 8) * names.length, height: 950 } });
await page.setContent(`<body style="margin:0;display:flex;gap:8px;background:#888">${names.map((n) => `<div style="width:${w}px;height:950px;overflow:hidden;background:#fff"><img style="width:100%" src="data:image/png;base64,${readFileSync(`test-results/vues/${n}.png`).toString('base64')}"></div>`).join('')}`);
await page.waitForTimeout(300);
await page.screenshot({ path: `test-results/${out}` });
await browser.close();
