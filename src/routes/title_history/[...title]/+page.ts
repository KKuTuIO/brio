import type { PageLoad } from './$types';
import { firstRevision, logEvents } from '$lib/wiki/history';

export const load: PageLoad = async ({ params }) => {
	const title = params.title!.replace(/_/g, ' ');
	const run = Promise.all([firstRevision(title), logEvents(title, ['move', 'delete'])]).then(([first, events]) => ({ first, events }));
	run.catch(() => {});
	return { title, life: run };
}
