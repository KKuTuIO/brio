import { env } from '$env/dynamic/private';
import { mwRead } from '$lib/server/mw';
import { loadSite } from '$lib/server/site';

export async function load({ request, url, cookies }) {
	const cookie = request.headers.get('cookie') ?? undefined;
	const fresh = cookies.get('brio_fresh') === '1';
	// 최근 변경은 사이트 정보에 기대지 않는다(범위는 환경변수). 기다리지 말고 바로 시작한다.
	const recent = mwRead(
		{ action: 'query', list: 'recentchanges', rclimit: '10', rcprop: 'title|timestamp', rctype: 'edit|new', rcshow: '!bot', rcnamespace: env.RC_NAMESPACES || '0|4|10|12|14' },
		{ cookie, tag: '__recent', fresh }
	).then((j) => j.query.recentchanges.map((c: any) => ({ title: c.title as string, ts: c.timestamp as string })));
	recent.catch(() => {});
	const site = await loadSite();
	const mwHosts = [...new Set([env.MW_ORIGIN, site.server].flatMap((u) => { try { return u ? [new URL(u).hostname] : []; } catch { return []; } }))];
	return { site, recent, mwHosts, origin: (env.SITE_ORIGIN || url.origin).replace(/\/$/, ''), noindexAll: env.NOINDEX === '1' };
}
