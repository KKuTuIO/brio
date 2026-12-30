import { editDeniedOf } from '../editDenied';
import { tidyParsoid } from '../parsoid';

type ReadOptions = { tag?: string; fresh?: boolean };
const SITE_TTL = 10 * 60_000;
const inflight = new Map<string, Promise<unknown>>();
const publicCache = new Map<string, { value: unknown; expires: number }>();
let generation = 0;

export class MwError extends Error {
 constructor(public code: string, message: string) { super(message); }
}

// Only concurrent identical requests share a result. Never retain
// authenticated wiki data in persistent or shared caches.
function single<T>(key: string, run: () => Promise<T>): Promise<T> {
 const id = generation + ':' + key;
 const hit = inflight.get(id);
 if (hit) return hit as Promise<T>;
 const p = run().finally(() => { if (inflight.get(id) === p) inflight.delete(id); });
 inflight.set(id, p);
 return p;
}

async function rawApi(params: Record<string, string>, opts: ReadOptions = {}): Promise<any> {
 const query = new URLSearchParams({ ...params, format: 'json', formatversion: '2' });
 if (opts.fresh) query.set('_fresh', Date.now().toString(36));
 const res = await fetch('/api.php?' + query, {
  credentials: opts.tag === '__site' ? 'omit' : 'same-origin',
  cache: 'no-store',
  signal: AbortSignal.timeout(15_000),
  redirect: 'error'
 });
 if (!res.ok) throw new MwError('http' + res.status, `MediaWiki answered ${res.status}`);
 const json = await res.json();
 if (json.error) throw new MwError(json.error.code, json.error.info);
 return json;
}

async function publicRead<T>(key: string, run: () => Promise<T>, fresh = false): Promise<T> {
 const hit = publicCache.get(key);
 if (!fresh && hit && hit.expires > Date.now()) return hit.value as T;
 const epoch = generation;
 return single('public:' + key + (fresh ? ':fresh' : ''), run).then((value) => {
  if (epoch === generation) {
   if (publicCache.size >= 100) publicCache.delete(publicCache.keys().next().value!);
   publicCache.set(key, { value, expires: Date.now() + SITE_TTL });
  }
  return value;
 });
}

export async function mwRead(params: Record<string, string>, opts: ReadOptions = {}): Promise<any> {
 const key = JSON.stringify(Object.entries(params).sort(([a], [b]) => a.localeCompare(b)));
 if (opts.tag === '__site') return publicRead('api:' + key, () => rawApi(params, opts), opts.fresh);
 return single('api:' + key + (opts.fresh ? ':fresh' : ''), () => rawApi(params, opts));
}

export async function mwHtml(path: string): Promise<string> {
 if (!path.startsWith('/index.php?')) throw new Error('Invalid wiki HTML path');
 return publicRead('html:' + path, async () => {
  const res = await fetch(path, { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(15_000), headers: { 'accept-language': 'ko' }, redirect: 'error' });
  if (!res.ok) throw new MwError('http' + res.status, `MediaWiki answered ${res.status}`);
  return res.text();
 });
}

export const mwFresh = (params: Record<string, string>) => rawApi(params, { fresh: true });

export function purge() {
 generation++;
 inflight.clear();
 publicCache.clear();
}

export type Article = {
	title: string;
	displaytitle: string;
	pageid: number;
	revid: number;
	html: string;
	sections: import('../wikitext').Section[];
	categories: string[];
	redirectedFrom?: string;
	redirectTo?: string;
	touched?: string;
	lastUser?: string;
	protection: string | null;
	watched: boolean;
	talkExists: boolean;
	editDenied: string | null;
};

export async function redirectTarget(title: string, fresh?: boolean): Promise<string | null> {
	const j = await mwRead({ action: 'query', titles: title, redirects: '1' }, { tag: title, fresh }).catch(() => null);
	return j?.query?.redirects?.[0]?.to ?? null;
}

// 같은 parse 결과에 대해 정리를 반복하지 않는다(캐시된 응답 객체가 같으면 같은 문자열을 돌려준다).
const tidied = new WeakMap<object, string>();

const MISSING = ['missingtitle', 'invalidtitle', 'pagecannotexist'];

// 문서 본문 parse. loadArticle과 넘겨주기 판별이 같은 요청을 쓰므로(중복 제거로 한 번만 나간다) 여기서 만든다.
function parseOf(title: string, opts: { noRedirect?: boolean; oldid?: string | null; fresh?: boolean }) {
	const rd: Record<string, string> = opts.noRedirect ? {} : { redirects: '1' };
	return mwRead(
		{ action: 'parse', ...(opts.oldid ? { oldid: opts.oldid } : { page: title, ...rd }), prop: 'text|displaytitle|categories|sections|revid|properties|redirects', disablelimitreport: '1', disabletoc: '1', useskin: 'vector-2022' },
		{ tag: title, fresh: opts.fresh }
	);
}

// 넘겨주기 대상. parse 응답에 이미 들어 있어서 별도 질의가 필요 없고, 문서 정보 질의를 기다리지도 않는다.
// 대상 문서가 없어서 parse가 실패할 때만 예전처럼 질의로 확인한다.
export async function redirectOf(title: string, fresh?: boolean): Promise<string | null> {
	const j = await parseOf(title, { fresh }).catch((e) => {
		if (e instanceof MwError && MISSING.includes(e.code)) return null;
		throw e;
	});
	return j ? (j.parse.redirects?.[0]?.to ?? null) : redirectTarget(title, fresh);
}

export async function loadArticle(title: string, opts: { noRedirect?: boolean; oldid?: string | null; fresh?: boolean } = {}): Promise<Article | null> {
	const rd: Record<string, string> = opts.noRedirect ? {} : { redirects: '1' };
	const [parsed, info] = await Promise.all([
		parseOf(title, opts).catch((e) => {
			if (e instanceof MwError && MISSING.includes(e.code)) return null;
			throw e;
		}),
		mwRead({ action: 'query', titles: title, ...rd, prop: 'revisions|info', rvprop: 'timestamp|user', rvslots: 'main', inprop: 'protection|watched|talkid', intestactions: 'edit', intestactionsdetail: 'full', errorformat: 'plaintext', errorlang: 'ko' }, { tag: title, fresh: opts.fresh }).catch(() => null)
	]);
	if (!parsed) return null;
	const p = parsed.parse;
	const page = info?.query?.pages?.[0];
	const rev = page?.revisions?.[0];
	let html = tidied.get(p);
	if (html === undefined) tidied.set(p, (html = tidyParsoid(p.text)));
	return {
		title: p.title,
		displaytitle: p.displaytitle,
		pageid: p.pageid,
		revid: p.revid,
		html,
		sections: p.sections ?? [],
		categories: (p.categories ?? []).filter((c: any) => !c.hidden).map((c: any) => c.category),
		redirectedFrom: info?.query?.redirects?.[0]?.from ?? p.redirects?.[0]?.from,
		redirectTo: p.redirects?.[0]?.to,
		touched: rev?.timestamp,
		lastUser: rev?.user,
		protection: page?.protection?.find((x: any) => x.type === 'edit')?.level ?? null,
		watched: !!page?.watched,
		talkExists: !!page?.talkid,
		editDenied: editDeniedOf(page?.actions?.edit)
	};
}
