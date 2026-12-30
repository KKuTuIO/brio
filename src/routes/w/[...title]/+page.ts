import type { PageLoad } from './$types';
import { redirect } from '@sveltejs/kit';
import { config } from '$lib/wiki/config';
import { loadArticle, mwRead, redirectOf, redirectTarget } from '$lib/wiki/mw';
import { isSpecialTitle, loadSite } from '$lib/wiki/site';
import { splitTitle } from '$lib/ns';
import { embedSrc } from '$lib/mwUrl';
import { loadFile } from '$lib/wiki/files';
import { articlePath } from '$lib/wikitext';
import type { Seo } from '$lib/seo';

export type Members = { subcats: string[]; pages: string[]; files: string[]; total: number };
export type Reroute = { to: string; hard: boolean } | null;

export const load: PageLoad = async ({ params, url }) => {
 const title = params.title!.replace(/_/g, ' ');
 if (/^(?:special|특수):\s*(?:linkaccounts|계정\s*연결)$/i.test(title)) redirect(302, '/link');
 // The native origin normally handles this callback. A SPA fallback must also
 // forward the complete callback query to MediaWiki, never process it itself.
 if (/^[^/:]+:KKuTuIOOIDCCallback$/i.test(title)) {
  const q = new URLSearchParams(url.search);
  q.set('title', 'Special:KKuTuIOOIDCCallback');
  location.replace('/index.php?' + q.toString());
  return new Promise<never>(() => {});
 }
 const noRedirect = url.searchParams.get('redirect') === 'no';
 const fresh = document.cookie.split(';').some((part) => part.trim() === 'brio_fresh=1');
 const site = await loadSite();
 const rev = url.searchParams.get('rev');
 const from = url.searchParams.get('from');
 const special = await isSpecialTitle(title);
 const seo: Seo = { title: `${title} - ${site.sitename}`, description: '', image: null, type: special ? 'website' : 'article', path: articlePath(title), noindex: special || !!rev || !!from };
 if (special) return { title, article: null, members: null, from, rev, embed: embedSrc(title, url.search), reroute: null as Reroute, file: null, seo };
 const article = loadArticle(title, { noRedirect, oldid: rev, fresh });
 const reroute: Promise<Reroute> = noRedirect ? Promise.resolve(null) : (rev ? redirectTarget(title, fresh) : redirectOf(title, fresh)).then((target) => target ? { to: `${articlePath(target)}?from=${encodeURIComponent(title)}`, hard: false } : null);
 const ns = splitTitle(title, site.ns).id;
 const members: Promise<Members | null> = ns === 14 ? mwRead({ action: 'query', list: 'categorymembers', cmtitle: title, cmlimit: '500', cmprop: 'title|type', cmsort: 'sortkey' }, { tag: title }).then((j) => {
  const m: any[] = j.query.categorymembers;
  return { subcats: m.filter((x) => x.type === 'subcat').map((x) => x.title), pages: m.filter((x) => x.type === 'page').map((x) => x.title), files: m.filter((x) => x.type === 'file').map((x) => x.title), total: m.length };
 }) : Promise.resolve(null);
 const file = ns === 6 ? loadFile(title, site.server) : Promise.resolve(null);
 for (const p of [article, members, reroute, file]) p.catch(() => {});
 return { title, article, members, from, rev, embed: null as string | null, reroute, file, seo: { ...seo, noindex: config.noindex || seo.noindex } };
};
