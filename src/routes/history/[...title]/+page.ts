import type { PageLoad } from './$types';
import { revisionPage } from '$lib/wiki/history';

export const load: PageLoad = async ({ params, url }) => {
	const title = params.title!.replace(/_/g, ' ');
	const run = revisionPage(title, url.searchParams.get('start'));
	run.catch(() => {});
	return { title, revs: run };
}
