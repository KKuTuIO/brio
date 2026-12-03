import { redirect } from '@sveltejs/kit';
import { loadSite } from '$lib/server/site';
import { articlePath } from '$lib/wikitext';

export async function load({ url }) {
	const err = url.searchParams.get('login_error');
	redirect(307, articlePath((await loadSite()).mainpage) + (err ? '?login_error=' + encodeURIComponent(err) : ''));
}
