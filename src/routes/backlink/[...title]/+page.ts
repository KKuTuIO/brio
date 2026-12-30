import type { PageLoad } from './$types';
import { mwRead } from '$lib/wiki/mw';
import { loadSite } from '$lib/wiki/site';

export type Backlink = { title: string; redirect: boolean; ns: number };

export const load: PageLoad = async ({ params }) => {
	const title = params.title!.replace(/_/g, ' ');
	const site = await loadSite();
	const run = mwRead({ action: 'query', list: 'backlinks', bltitle: title, bllimit: '500', blredirect: '1' }, { tag: title }).then((j) =>
		(j.query.backlinks as any[]).map((b): Backlink => ({ title: b.title, redirect: !!b.redirect, ns: b.ns }))
	);
	run.catch(() => {});
	return { title, links: run };
}
