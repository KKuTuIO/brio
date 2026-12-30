import type { PageLoad } from './$types';
import { redirect } from '@sveltejs/kit';
import { loadSite } from '$lib/wiki/site';
import { articlePath } from '$lib/wikitext';

export const load: PageLoad = async ({ url }) => {
	const err = url.searchParams.get('login_error');
	redirect(307, articlePath((await loadSite()).mainpage) + (err ? '?login_error=' + encodeURIComponent(err) : ''));
}
