import { afterEach, expect, test, vi } from 'vitest';
import { mwRead, purge } from './mw';
afterEach(() => { purge(); vi.unstubAllGlobals(); });

test('uses same-origin credentials and does not retain authenticated data', async () => {
 const fetcher = vi.fn(async (_url: string, _options: RequestInit) => new Response(JSON.stringify({ query: { value: 1 } })));
 vi.stubGlobal('fetch', fetcher);
 const p = { action: 'query', meta: 'userinfo' };
 await mwRead(p);
 await mwRead(p);
 expect(fetcher).toHaveBeenCalledTimes(2);
 expect(fetcher.mock.calls[0]).toEqual([expect.stringMatching(/^\/api\.php\?/), expect.objectContaining({ credentials: 'same-origin', cache: 'no-store', redirect: 'error' })]);
});

test('deduplicates concurrent requests and caches only anonymous site metadata', async () => {
 const fetcher = vi.fn(async (_url: string, _options: RequestInit) => new Response(JSON.stringify({ query: {} })));
 vi.stubGlobal('fetch', fetcher);
 const p = { action: 'query', meta: 'siteinfo' };
 await Promise.all([mwRead(p, { tag: '__site' }), mwRead(p, { tag: '__site' })]);
 await mwRead(p, { tag: '__site' });
 expect(fetcher).toHaveBeenCalledTimes(1);
 expect(fetcher).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ credentials: 'omit' }));
 purge();
 await mwRead(p, { tag: '__site' });
 expect(fetcher).toHaveBeenCalledTimes(2);
});
