import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium } from 'playwright-core';

const root = resolve('build');
const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.woff': 'font/woff', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain' };
let calls = [];
function api(q) {
 if (q.get('action') === 'parse') return { parse: { title: 'Static Test', displaytitle: 'Static Test', pageid: 1, revid: 1, text: '<p>Static CDN smoke article</p>', sections: [], categories: [], redirects: [] } };
 if (q.get('meta') === 'siteinfo') return { query: { general: { sitename: 'Brio smoke', mainpage: 'Static Test' }, namespaces: { 0: { id: 0, name: '', canonical: '' }, '-1': { id: -1, name: 'Special', canonical: 'Special' } }, namespacealiases: [], rightsinfo: {} } };
 if (q.get('meta') === 'userinfo') return { query: { userinfo: { id: 0, name: 'Anonymous', anon: true, rights: [] } } };
 if (q.get('meta') === 'allmessages') return { query: { allmessages: [] } };
 if (q.get('list') === 'recentchanges') return { query: { recentchanges: [] } };
 if (q.get('list') === 'random') return { query: { random: [{ title: 'Static Test' }] } };
 return { query: { pages: [{ title: 'Static Test', revisions: [{ timestamp: '2026-01-01T00:00:00Z', user: 'Editor', slots: { main: { content: '' } } }] }] } };
}
const server = createServer(async (req, res) => {
 try {
  const url = new URL(req.url, 'http://localhost');
  calls.push(url.pathname);
  if (url.pathname === '/api.php') {
   res.writeHead(200, { 'Content-Type': 'application/json' });
   return res.end(JSON.stringify(api(url.searchParams)));
  }
  if (url.pathname === '/index.php') {
   res.writeHead(200, { 'Content-Type': 'text/html' });
   return res.end('<html><body><h1 id="firstHeading">Native MediaWiki</h1></body></html>');
  }
  const candidate = resolve(root, '.' + decodeURIComponent(url.pathname));
  if (candidate !== root && !candidate.startsWith(root + sep)) { res.writeHead(403); return res.end(); }
  const isFile = await stat(candidate).then(s => s.isFile()).catch(() => false);
  const file = isFile ? candidate : resolve(root, 'index.html');
  res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
  return res.end(await readFile(file));
 } catch (e) { res.writeHead(500); res.end(String(e)); }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
let browser;
try {
 const base = 'http://127.0.0.1:' + server.address().port;
 browser = await chromium.launch({ headless: true });
 const page = await browser.newPage();
 await page.goto(base + '/w/Static_Test');
 await page.getByText('Static CDN smoke article', { exact: true }).waitFor({ timeout: 30000 });
 assert(calls.includes('/api.php'), 'SPA must fetch MediaWiki API directly');
 assert(!calls.some(p => p.endsWith('/__data.json') || p === '/_/purge'), 'Unexpected SvelteKit server request');
 await page.goto(base + '/w/Special:Example');
 await page.frameLocator('iframe').getByText('Native MediaWiki', { exact: true }).waitFor({ timeout: 30000 });
 console.log('Static SPA browser smoke passed: document, API, native iframe; no server data endpoints.');
} finally {
 await browser?.close();
 server.close();
}
