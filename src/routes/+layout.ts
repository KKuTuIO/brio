import type { LayoutLoad } from './$types';
import { config } from '$lib/wiki/config';

import { mwRead } from '$lib/wiki/mw';
import { loadSite } from '$lib/wiki/site';

export const ssr = false;

export const load: LayoutLoad = async ({ url }) => {
	const fresh = document.cookie.split(';').some((part) => part.trim() === 'brio_fresh=1');
	// 최근 변경은 사이트 정보에 기대지 않는다(범위는 환경변수). 기다리지 말고 바로 시작한다.
	const recent = mwRead(
		{ action: 'query', list: 'recentchanges', rclimit: '10', rcprop: 'title|timestamp', rctype: 'edit|new', rcshow: '!bot', rcnamespace: config.rcNamespaces || '0|4|10|12|14' },
		{ tag: '__recent', fresh }
	).then((j) => j.query.recentchanges.map((c: any) => ({ title: c.title as string, ts: c.timestamp as string })));
	recent.catch(() => {});
	const site = await loadSite();
	const mwHosts = [...new Set([config.mwOrigin, site.server].flatMap((u) => { try { return u ? [new URL(u).hostname] : []; } catch { return []; } }))];
	return { site, recent, mwHosts, origin: (config.siteOrigin || url.origin).replace(/\/$/, ''), noindexAll: config.noindex };
}
