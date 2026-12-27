/**
 * Fabrique public/hors-connexion.html (page de secours) et pose sa version dans public/sw.js.
 * À relancer après tout changement dans hors-connexion/ : `npm run offline:page`. Voir README.md.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { offlinePage, pageVersion, withVersion } from './page.ts';

const html = offlinePage();
writeFileSync('public/hors-connexion.html', html);
writeFileSync('public/sw.js', withVersion(readFileSync('public/sw.js', 'utf8'), pageVersion(html)));
console.log(`public/hors-connexion.html : ${Math.round(html.length / 1024)} Ko, version ${pageVersion(html)}`);
