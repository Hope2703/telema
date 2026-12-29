// Fabrique docs/Telema-projet.pdf à partir de docs/PROJET.md : npm run document
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { at, root } from './env.mjs';

const body = execFileSync('php', ['-r', 'require "vendor/autoload.php"; echo (new League\\CommonMark\\GithubFlavoredMarkdownConverter)->convert(file_get_contents("docs/PROJET.md"));'], { cwd: root, encoding: 'utf8' })
    // Espaces insécables : « : » ou « ? » ne passe jamais seul à la ligne.
    .replace(/ ([:;?!»])/g, '&nbsp;$1').replaceAll('« ', '«&nbsp;');
const font = (p) => pathToFileURL(at('node_modules', '@fontsource-variable', p)).href;
const page = at('docs', '.document.html');
writeFileSync(page, `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Telema, le projet expliqué</title><style>
@font-face { font-family: T; src: url(${font('bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2')}); font-weight: 200 800; }
@font-face { font-family: B; src: url(${font('figtree/files/figtree-latin-wght-normal.woff2')}); font-weight: 300 900; }
body { font: 10.8pt/1.5 B; color: #14211b; margin: 0; }
h1, h2, h3 { font-family: T; line-height: 1.15; letter-spacing: -.015em; break-after: avoid; }
h1 { font-size: 30pt; margin: 0 0 8pt; } h2 { font-size: 17pt; margin: 22pt 0 7pt; color: #0b6b4f; } h3 { font-size: 12.5pt; margin: 14pt 0 4pt; }
p, li { orphans: 3; widows: 3; } ul, ol { padding-left: 16pt; } li { margin: 3pt 0; }
img { width: 100%; border: 1px solid #d8e0db; border-radius: 6pt; break-inside: avoid; }
table { border-collapse: collapse; width: 100%; margin: 8pt 0; font-size: 10pt; } th, td { text-align: left; vertical-align: top; padding: 5pt 8pt 5pt 0; border-bottom: 1px solid #d8e0db; } tr { break-inside: avoid; }
pre { font-size: 8.4pt; line-height: 1.35; background: #f4f7f5; padding: 9pt; border-radius: 6pt; break-inside: avoid; } code { font-family: Consolas, monospace; } a { color: #0b6b4f; }
</style>${body}`);
const browser = await chromium.launch();
try {
    const p = await browser.newPage();
    await p.goto(pathToFileURL(page).href);
    // Un lien vers un autre fichier du dépôt ne mène nulle part depuis un PDF : on garde seulement son nom.
    await p.evaluate(() => document.querySelectorAll('a[href^="file:"]').forEach((a) => a.replaceWith(...a.childNodes)));
    await p.evaluate(() => document.fonts.ready);
    await p.pdf({ path: at('docs', 'Telema-projet.pdf'), format: 'A4', margin: { top: '18mm', bottom: '18mm', left: '18mm', right: '18mm' }, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="font:8px sans-serif;color:#4c5c54;width:100%;padding:0 18mm;display:flex;justify-content:space-between"><span>Telema. Démonstration non officielle, données fictives.</span><span class="pageNumber"></span></div>' });
} finally { await browser.close(); rmSync(page); }
console.log('docs/Telema-projet.pdf');
