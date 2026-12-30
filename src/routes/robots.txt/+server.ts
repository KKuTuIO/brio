import { config } from '$lib/wiki/config';

export const prerender = true;
import policy from './policy.txt?raw';

export function GET({ url }: { url: URL }) {
	const origin = (config.siteOrigin || url.origin).replace(/\/$/, '');
	const body = policy.trim() ? policy
		: config.noindex ? 'User-agent: *\nDisallow: /\n'
		: `User-agent: *\nAllow: /w/\nDisallow: /edit/\nDisallow: /history/\nDisallow: /diff/\nDisallow: /backlink/\nDisallow: /discuss/\nDisallow: /thread/\nDisallow: /mw\nDisallow: /search\nDisallow: /recent\nDisallow: /link\nDisallow: /api.php\nDisallow: /index.php\nDisallow: /random\n\n`;
	return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
