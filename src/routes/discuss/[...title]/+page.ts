import type { PageLoad } from './$types';
import { loadArticle } from '$lib/wiki/mw';
import { loadSite } from '$lib/wiki/site';
import { talkOf, splitTitle } from '$lib/ns';

export const load: PageLoad = async ({ params }) => {
	const site = await loadSite();
	const subject = params.title!.replace(/_/g, ' ');
	const base = splitTitle(subject, site.ns).id % 2 === 1 ? (talkOf(subject, site.ns) ?? subject) : subject;
	const talkTitle = talkOf(base, site.ns) ?? base;
	const run = loadArticle(talkTitle).then((t) => ({ exists: !!t, topics: (t?.sections ?? []).filter((x) => x.toclevel === 1 && !x.index.startsWith('T-')).map((x) => ({ index: x.index, title: x.line })) }));
	run.catch(() => {});
	return { subject: base, talkTitle, talk: run };
}
