import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
const root = 'build';
const files = await readdir(root, { recursive: true });
for (const required of ['index.html', 'robots.txt']) {
 if (!(await stat(join(root, required))).isFile()) throw new Error('Missing static file: ' + required);
}
if (!files.some(f => f.startsWith('_app/immutable/') && f.endsWith('.js'))) throw new Error('No client bundle');
if (files.some(f => /(^|\/)(_worker\.js|_routes\.json|server\.js|\.env(?:\.|$))$/.test(f))) throw new Error('Unexpected server runtime or private env file');
if (!(await readFile(join(root, 'index.html'), 'utf8')).includes('_app/')) throw new Error('Missing SPA bootstrap');
console.log('Verified static SPA: HTML, robots.txt and immutable client assets; no Worker entry point.');
