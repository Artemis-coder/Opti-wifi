import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import vm from 'node:vm';
import { ART_DARK } from './art.ts';
import { isNeeded } from './data.ts';
import { diagnose, hostDown, isMissingChunk } from './diagnose.ts';
import { PAGES_CACHE } from './kept.ts';
import { offlinePage, pageVersion } from './page.ts';
import { OUTAGE } from './texts.ts';

const sw = readFileSync('public/sw.js', 'utf8');
const published = readFileSync('public/hors-connexion.html', 'utf8');
const RESCUE = `secours-optispace-${pageVersion(published)}`;

describe('page de secours', () => {
  it('est à jour (sinon : npm run offline:page)', () => {
    assert.equal(published, offlinePage());
    assert.ok(sw.includes(`const SECOURS = '${RESCUE}';`));
  });
  it('ne demande aucun fichier au réseau', () => {
    assert.doesNotMatch(published, /<(link|img|iframe)\b|<script[^>]+src|url\(|@import/);
    assert.ok(published.includes(OUTAGE.offline.title));
  });
  it('mêmes noms de cache et mêmes couleurs partout', () => {
    assert.equal(PAGES_CACHE, `optispace-pages-${/const VERSION = '(\w+)'/.exec(sw)![1]}`);
    const css = readFileSync('src/app/globals.css', 'utf8').replace(/\s/g, '');
    for (const rule of ART_DARK.split(';').filter(Boolean)) assert.ok(css.includes(rule), rule);
  });
});

describe('diagnostic', () => {
  const net = (ping: () => Promise<Response>, other: () => Promise<Response>, onLine = true) => ({
    fetch: ((u: string) => (u === '/api/ping' ? ping() : other())) as typeof fetch,
    onLine: () => onLine,
  });
  const ok = async () => new Response(null), ko = async () => Promise.reject(new TypeError('Failed to fetch'));
  it('distingue la connexion et OptiSpace', async () => {
    assert.equal(await diagnose(net(ok, ko)), null);
    assert.equal(await diagnose(net(async () => new Response(null, { status: 503 }), ok)), 'down');
    assert.equal(await diagnose(net(ko, ok)), 'down');
    assert.equal(await diagnose(net(ko, ko)), 'offline', 'Wi-Fi sans internet');
    assert.equal(await diagnose(net(ko, ok, false)), 'offline');
  });
  it('reconnaît une panne d’hébergement et un morceau de page absent', () => {
    assert.ok(hostDown(new Response(null, { status: 503 })));
    assert.ok(hostDown(new Response(null, { status: 500, headers: { 'x-vercel-error': 'X' } })));
    assert.ok(!hostDown(new Response(null, { status: 500 })));
    assert.ok(isMissingChunk(new Error('Failed to load chunk /_next/static/chunks/a.js from module 1')));
    assert.ok(!isMissingChunk(new Error('x is undefined')));
  });
});

describe('données nécessaires à une page', () => {
  it('la donnée principale manque : oui ; un encart : non', () => {
    assert.ok(isNeeded('/dashboard', '/api/collector/dashboard'));
    assert.ok(isNeeded('/pos/12', 'db:points_of_sale'));
    assert.ok(isNeeded('/collections/12', 'db:collections'));
    assert.ok(isNeeded('/collections/new', 'db:points_of_sale'));
    assert.ok(isNeeded('/platform/clients/12', '/api/platform/clients/12'));
    assert.ok(isNeeded('/platform/system', '/api/platform/system-health'));
    for (const d of ['/api/notifications', '/api/account/notices', 'db:subscriptions', 'db:wifi_spaces', '/api/platform/system-health']) assert.ok(!isNeeded('/dashboard', d), d);
    assert.ok(!isNeeded('/collections/new', 'db:collections'));
    assert.ok(!isNeeded('/platform/dashboard', '/api/platform/system-health'));
    assert.ok(!isNeeded('/subscription/paiement', '/api/payments/saspay/status'), 'suivi d’un paiement : jamais remplacé');
  });
});

/** Service worker exécuté avec un navigateur imité. */
function worker(network: (url: string) => Promise<Response>) {
  const handlers: Record<string, (e: unknown) => void> = {};
  const stores = new Map<string, Map<string, Response>>([['secours-optispace-ancienne', new Map()], ['optispace-pages-v1', new Map()], ['autre', new Map()]]);
  const told: unknown[] = [];
  const url = (r: string | { url: string }) => new URL(typeof r === 'string' ? r : r.url, 'https://essai.test').href;
  const open = async (name: string) => {
    const m = stores.get(name) ?? new Map<string, Response>();
    stores.set(name, m);
    return { match: async (k: string) => m.get(url(k))?.clone(), put: async (k: string, r: Response) => void m.set(url(k), r) };
  };
  const answer = async (r: string | { url: string }) => {
    const res = await network(url(r));
    Object.defineProperty(res, 'type', { value: 'basic' });
    return res;
  };
  vm.runInNewContext(sw, {
    self: {
      location: { origin: 'https://essai.test', hostname: 'essai.test' },
      addEventListener: (t: string, f: (e: unknown) => void) => void (handlers[t] = f),
      skipWaiting() {},
      clients: { claim() {}, get: async () => ({ postMessage: (m: unknown) => told.push(m) }) },
    },
    caches: { open, keys: async () => [...stores.keys()], delete: async (n: string) => stores.delete(n) },
    fetch: answer, Response, URL, Promise,
  });
  const run = async (type: string, event: Record<string, unknown> = {}) => {
    const waits: Promise<unknown>[] = [];
    let reply: Promise<Response> | null = null;
    handlers[type]({ waitUntil: (p: Promise<unknown>) => void waits.push(p), respondWith: (p: Promise<Response>) => void (reply = p), ...event });
    const r = reply ? await (reply as Promise<Response>) : null;
    await Promise.all(waits);
    return r;
  };
  const ask = (path: string, mode: string, aborted = false) =>
    run('fetch', { clientId: 'onglet', request: { url: `https://essai.test${path}`, method: 'GET', mode, headers: new Headers(), signal: { aborted } } });
  return { run, open: (path: string) => ask(path, 'navigate'), data: (path: string, aborted = false) => ask(path, 'cors', aborted), stores, handlers, told };
}

describe('service worker', () => {
  const rescuePage = () => new Response(published, { headers: { 'Content-Type': 'text/html' } });
  const cut = () => Promise.reject(new TypeError('Failed to fetch'));
  const site = () => {
    let state: 'ok' | 'cut' | 'down' | 'bug' = 'ok';
    const w = worker(async (u) => {
      if (state === 'cut') return cut();
      if (state === 'down') return new Response('panne', { status: 503 });
      if (u.endsWith('/hors-connexion.html')) return rescuePage();
      return new Response(`contenu ${new URL(u).pathname}`, { status: state === 'bug' ? 500 : 200 });
    });
    return { w, set: (s: typeof state) => void (state = s) };
  };
  const text = async (r: Response | null) => (await r!.text());

  it('garde la page de secours, jette l’ancienne, et ne touche pas aux copies hors ligne', async () => {
    const { w } = site();
    await w.run('install');
    await w.run('activate');
    assert.deepEqual([...w.stores.keys()].sort(), ['autre', 'optispace-pages-v1', RESCUE].sort());
  });
  it('la déconnexion efface les copies, pas la page de secours', async () => {
    const { w } = site();
    await w.run('install');
    await w.open('/dashboard');
    await w.run('message', { data: { type: 'optispace:clear-cache' } });
    assert.ok(w.stores.has(RESCUE) && !w.stores.has('optispace-pages-v1'));
  });
  it('sans réseau : la copie d’abord, sinon « Oups ! » ; l’icône de l’app ouvre le tableau de bord gardé', async () => {
    const { w, set } = site();
    await w.run('install');
    await w.open('/dashboard');
    await w.open('/pos');
    set('cut');
    assert.equal(await text(await w.open('/pos')), 'contenu /pos');
    const oops = await w.open('/settings');
    assert.equal(oops!.status, 503);
    assert.match(await text(oops), /<html lang="fr" data-outage="offline">/);
    assert.equal(await text(await w.open('/')), 'contenu /dashboard');
  });
  it('panne d’hébergement : « OptiSpace ne répond pas » ; erreur d’OptiSpace : sa propre réponse', async () => {
    const { w, set } = site();
    await w.run('install');
    set('down');
    assert.match(await text(await w.open('/pos')), /<html lang="fr" data-outage="down">/);
    set('bug');
    assert.equal(await text(await w.open('/pos')), 'contenu /pos');
  });
  it('données : la copie si elle existe, sinon l’onglet est prévenu', async () => {
    const { w, set } = site();
    await w.data('/api/dashboard');
    for (const s of ['cut', 'down'] as const) {
      set(s);
      assert.equal(await text(await w.data('/api/dashboard')), 'contenu /api/dashboard');
    }
    assert.equal(w.told.length, 0);
    assert.equal((await w.data('/api/support'))!.status, 503);
    set('cut');
    await assert.rejects(w.data('/api/invoices'));
    await assert.rejects(w.data('/api/reports', true), 'demande abandonnée');
    assert.deepEqual(w.told.map((m) => (m as { path: string }).path), ['/api/support', '/api/invoices']);
  });
  it('données illisibles côté serveur (500) : la réponse passe, et l’onglet est prévenu', async () => {
    const { w, set } = site();
    await w.data('/api/dashboard');
    set('bug');
    assert.equal((await w.data('/api/dashboard'))!.status, 500);
    assert.deepEqual(w.told.map((m) => (m as { path: string }).path), ['/api/dashboard']);
  });
  it('sans page de secours gardée, rien ne casse, et les notifications restent', async () => {
    const w = worker(cut);
    await w.run('install');
    await assert.rejects(w.open('/pos'));
    for (const h of ['push', 'notificationclick', 'message']) assert.ok(w.handlers[h], h);
  });
});
