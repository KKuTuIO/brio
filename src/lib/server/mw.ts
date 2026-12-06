import { editDeniedOf } from '../editDenied';
import { tidyParsoid } from '../parsoid';
import { env } from '$env/dynamic/private';

const origin = () => (env.MW_ORIGIN ?? 'http://127.0.0.1:8080').replace(/\/$/, '');

type Entry = { value: unknown; at: number; tag: string };
const cache = new Map<string, Entry>();
const refreshing = new Set<string>();
// 같은 요청이 동시에 여러 번 들어오면(레이아웃과 페이지가 같은 사이트 정보를 부르는 식) 하나만 보내고 결과를 나눠 쓴다.
const inflight = new Map<string, Promise<unknown>>();
function single<T>(key: string, run: () => Promise<T>): Promise<T> {
	const hit = inflight.get(key);
	if (hit) return hit as Promise<T>;
	const p = run().finally(() => inflight.delete(key));
	inflight.set(key, p);
	return p;
}

// 사이트 정보(내비·푸터·이름공간)는 거의 안 바뀌므로 오래 쓰고, 문서와 목록은 짧게 쓴다.
const ttlOf = (tag: string) => (tag === '__site' ? { fresh: 10 * 60_000, stale: 6 * 3_600_000 } : { fresh: 30_000, stale: 10 * 60_000 });
// 로그인하지 않은 요청은 Cloudflare 엣지에서도 캐시한다(인스턴스마다 따로인 메모리 캐시를 보완). MW_EDGE_CACHE=0이면 끈다.
const edgeSeconds = (tag: string) => (env.MW_EDGE_CACHE === '0' ? 0 : tag === '__site' ? 300 : 30);

const MAX_ENTRIES = 2000;

export class MwError extends Error {
	constructor(public code: string, message: string) {
		super(message);
	}
}

async function rawApi(params: Record<string, string>, cookie?: string, opts: { tag?: string; fresh?: boolean } = {}): Promise<any> {
	const lag = Number(env.MW_DEBUG_DELAY_MS);
	if (lag > 0) await new Promise((r) => setTimeout(r, lag));
	// 저장 직후에는 엣지 캐시를 건너뛰도록 주소를 바꾼다(MediaWiki는 모르는 변수를 경고만 하고 무시한다).
	const body = new URLSearchParams({ format: 'json', formatversion: '2', ...params, ...(opts.fresh ? { _fresh: Date.now().toString(36) } : {}) });
	const edge = !cookie && !opts.fresh ? edgeSeconds(opts.tag ?? '') : 0;
	const init: RequestInit & { cf?: unknown } = { headers: cookie ? { cookie } : {}, signal: AbortSignal.timeout(15_000) };
	if (edge > 0) init.cf = { cacheTtl: edge, cacheEverything: true };
	const res = await fetch(`${origin()}/api.php?${body}`, init);
	if (!res.ok) throw new MwError('http' + res.status, `MediaWiki answered ${res.status}`);
	const json = await res.json();
	if (json.error) throw new MwError(json.error.code, json.error.info);
	return json;
}

export async function mwRead(params: Record<string, string>, opts: { cookie?: string; tag?: string; fresh?: boolean } = {}): Promise<any> {
	const tag = opts.tag ?? '';
	if (opts.cookie && /(_session|UserID|Token)=/.test(opts.cookie)) return rawApi(params, opts.cookie, { tag });
	const key = JSON.stringify(params);
	const put = (value: unknown) => {
		if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!);
		cache.set(key, { value, at: Date.now(), tag });
		return value;
	};
	if (opts.fresh) return single('f:' + key, () => rawApi(params, undefined, { tag, fresh: true })).then(put);
	const hit = cache.get(key);
	const age = hit ? Date.now() - hit.at : Infinity;
	const ttl = ttlOf(hit?.tag ?? tag);
	if (hit && age < ttl.fresh) return hit.value;
	if (hit && age < ttl.stale) {
		if (!refreshing.has(key)) {
			refreshing.add(key);
			single('r:' + key, () => rawApi(params, undefined, { tag: hit.tag }))
				.then((value) => cache.set(key, { value, at: Date.now(), tag: hit.tag }))
				.catch(() => {})
				.finally(() => refreshing.delete(key));
		}
		return hit.value;
	}
	return single('r:' + key, () => rawApi(params, undefined, { tag })).then(put);
}

const htmlCache = new Map<string, { value: string; at: number }>();
const HTML_FRESH = 30 * 60_000;
const HTML_STALE = 6 * 3_600_000;
export async function mwHtml(path: string): Promise<string> {
	const load = () =>
		single('h:' + path, async () => {
			const res = await fetch(`${origin()}${path}`, { signal: AbortSignal.timeout(15_000), headers: { 'accept-language': 'ko' } });
			if (!res.ok) throw new MwError('http' + res.status, `MediaWiki answered ${res.status}`);
			const value = await res.text();
			htmlCache.set(path, { value, at: Date.now() });
			return value;
		});
	const hit = htmlCache.get(path);
	const age = hit ? Date.now() - hit.at : Infinity;
	if (hit && age < HTML_FRESH) return hit.value;
	if (hit && age < HTML_STALE) {
		load().catch(() => {});
		return hit.value;
	}
	return load();
}

export const mwFresh = rawApi;

export function purge(tag?: string) {
	if (!tag || tag === '__site') htmlCache.clear();
	for (const [k, e] of cache) if (!tag || e.tag === tag) cache.delete(k);
}

export async function mwProxy(path: string, init: { method: string; headers: Headers; body?: BodyInit | null; search: string; clientIp?: string }) {
	const headers = new Headers();
	for (const h of ['cookie', 'content-type', 'user-agent', 'accept-language']) {
		const v = init.headers.get(h);
		if (v) headers.set(h, v);
	}
	if (init.clientIp) headers.set('x-forwarded-for', init.clientIp);
	const request: RequestInit & { duplex: 'half' } = {
		method: init.method,
		headers,
		body: init.method === 'GET' || init.method === 'HEAD' ? undefined : init.body,
		redirect: 'manual',
		duplex: 'half',
		signal: AbortSignal.timeout(30_000)
	};
	return fetch(`${origin()}/${path}${init.search}`, request);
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

export async function redirectTarget(title: string, cookie?: string, fresh?: boolean): Promise<string | null> {
	const j = await mwRead({ action: 'query', titles: title, redirects: '1' }, { cookie, tag: title, fresh }).catch(() => null);
	return j?.query?.redirects?.[0]?.to ?? null;
}

// 같은 parse 결과에 대해 정리를 반복하지 않는다(캐시된 응답 객체가 같으면 같은 문자열을 돌려준다).
const tidied = new WeakMap<object, string>();

const MISSING = ['missingtitle', 'invalidtitle', 'pagecannotexist'];

// 문서 본문 parse. loadArticle과 넘겨주기 판별이 같은 요청을 쓰므로(중복 제거로 한 번만 나간다) 여기서 만든다.
function parseOf(title: string, cookie: string | undefined, opts: { noRedirect?: boolean; oldid?: string | null; fresh?: boolean }) {
	const rd: Record<string, string> = opts.noRedirect ? {} : { redirects: '1' };
	return mwRead(
		{ action: 'parse', ...(opts.oldid ? { oldid: opts.oldid } : { page: title, ...rd }), prop: 'text|displaytitle|categories|sections|revid|properties|redirects', disablelimitreport: '1', disabletoc: '1', useskin: 'vector-2022' },
		{ cookie, tag: title, fresh: opts.fresh }
	);
}

// 넘겨주기 대상. parse 응답에 이미 들어 있어서 별도 질의가 필요 없고, 문서 정보 질의를 기다리지도 않는다.
// 대상 문서가 없어서 parse가 실패할 때만 예전처럼 질의로 확인한다.
export async function redirectOf(title: string, cookie?: string, fresh?: boolean): Promise<string | null> {
	const j = await parseOf(title, cookie, { fresh }).catch((e) => {
		if (e instanceof MwError && MISSING.includes(e.code)) return null;
		throw e;
	});
	return j ? (j.parse.redirects?.[0]?.to ?? null) : redirectTarget(title, cookie, fresh);
}

export async function loadArticle(title: string, cookie?: string, opts: { noRedirect?: boolean; oldid?: string | null; fresh?: boolean } = {}): Promise<Article | null> {
	const rd: Record<string, string> = opts.noRedirect ? {} : { redirects: '1' };
	const [parsed, info] = await Promise.all([
		parseOf(title, cookie, opts).catch((e) => {
			if (e instanceof MwError && MISSING.includes(e.code)) return null;
			throw e;
		}),
		mwRead({ action: 'query', titles: title, ...rd, prop: 'revisions|info', rvprop: 'timestamp|user', rvslots: 'main', inprop: 'protection|watched|talkid', intestactions: 'edit', intestactionsdetail: 'full', errorformat: 'plaintext', errorlang: 'ko' }, { cookie, tag: title, fresh: opts.fresh }).catch(() => null)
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
