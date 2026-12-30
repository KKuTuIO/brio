import { expect, test, vi } from 'vitest';
import { GET } from './+server';

const config = vi.hoisted(() => ({ policy: '', settings: { noindex: true, siteOrigin: '' } }));
vi.mock('$lib/wiki/config', () => ({ config: config.settings }));
vi.mock('./policy.txt?raw', () => ({ get default() { return config.policy; } }));

test('serves the custom policy verbatim or falls back to the generated rules', async () => {
	const request = { url: new URL('https://wiki.example/robots.txt') };
	config.policy = '# Custom policy\n\nUser-agent: *\nAllow: /\n';
	const response = GET(request);
	expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
	expect(await response.text()).toBe(config.policy);

	config.policy = '\n';
	expect(await GET(request).text()).toBe('User-agent: *\nDisallow: /\n');
	config.settings.noindex = false;
	expect(await GET(request).text()).toContain('Allow: /w/\n');
});
