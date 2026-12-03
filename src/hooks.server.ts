import type { Handle } from '@sveltejs/kit';
import { mwProxy } from '$lib/server/mw';
import { loadSite } from '$lib/server/site';
import { embedSrc, SKIN, toShellPath } from '$lib/mwUrl';

const PASS = /^\/(?:api|index|load|rest|opensearch_desc)\.php$|^\/(?:images|resources|extensions|skins)\//;

// 끄투리오 통합 계정(IdP) 인증을 마치고 돌아오는 주소. 화면(iframe)에 그리지 않고 위키가 세션을 만든 뒤 보내는 곳으로 바로 이동시킨다.
const IDP_CALLBACK = /^\/w\/[^/:]+:KKuTuIOOIDCCallback$/i;

export const handle: Handle = async ({ event, resolve }) => {
	let { pathname, search } = event.url;
	let idpCallback = false;
	if (event.request.method === 'GET') {
		let decoded = pathname;
		try {
			decoded = decodeURIComponent(pathname);
		} catch {}
		if (IDP_CALLBACK.test(decoded)) {
			idpCallback = true;
			search = '?title=Special:KKuTuIOOIDCCallback' + (search ? '&' + search.slice(1) : '');
			pathname = '/index.php';
		}
	}
	if (PASS.test(pathname)) {
		const dest = event.request.headers.get('sec-fetch-dest');
		const inFrame = dest === 'iframe' && event.request.headers.get('sec-fetch-site') === 'same-origin';
		const skinned = event.url.searchParams.get('useskin') === SKIN;

		if (!idpCallback && pathname === '/index.php' && event.request.method === 'GET' && dest === 'document' && !skinned) {
			const to = toShellPath(event.url.pathname + search, event.url.origin, (await loadSite()).specialNames);
			if (to) return new Response(null, { status: 302, headers: { location: to } });
		}

		let clientIp: string | undefined;
		try {
			clientIp = event.getClientAddress();
		} catch {
		}
		const res = await mwProxy(pathname.slice(1), { method: event.request.method, headers: event.request.headers, body: event.request.body, search, clientIp });
		const headers = new Headers(res.headers);
		headers.delete('content-encoding');
		headers.delete('content-length');
		headers.delete('transfer-encoding');
		let loc = headers.get('location');
		if (loc) {
			loc = loc.replace(/^https?:\/\/[^/]+/, '');
			if (inFrame || skinned) {
				const m = loc.match(/^\/w\/([^?#]*)(\?[^#]*)?(#.*)?$/);
				if (m) loc = embedSrc(decodeURIComponent(m[1]).replace(/_/g, ' '), m[2] ?? '') + (m[3] ?? '');
				else if (loc.startsWith('/index.php?') && !/[?&]useskin=/.test(loc)) loc += (loc.includes('#') ? '' : '') + '&useskin=' + SKIN;
			}
			headers.set('location', loc);
		}
		if (inFrame) {
			headers.delete('x-frame-options');
			const csp = headers.get('content-security-policy');
			if (csp) headers.set('content-security-policy', csp.replace(/frame-ancestors[^;]*;?/gi, ''));
		}
		const out = new Headers();
		for (const [k, v] of headers) if (k !== 'set-cookie') out.append(k, v);
		for (const c of res.headers.getSetCookie()) out.append('set-cookie', c);
		if (inFrame && /text\/html/.test(out.get('content-type') ?? '')) {
			const html = (await res.text())
				.replace(/"wgBreakFrames":true/g, '"wgBreakFrames":false')
				.replace(/<html\b([^>]*)>/i, (_, attrs: string) => (/\bclass=/.test(attrs) ? `<html${attrs.replace(/\bclass="/, 'class="brio-embed ')}>` : `<html class="brio-embed"${attrs}>`))
				.replace(/<head\b[^>]*>/i, (m) => `${m}<link id="brio-embed-css" rel="stylesheet" href="/embed.css">`);
			return new Response(html, { status: res.status, headers: out });
		}
		return new Response(res.body, { status: res.status, headers: out });
	}
	const res = await resolve(event);
	if (event.locals.status && event.locals.status !== res.status) {
		return new Response(res.body, { status: event.locals.status, headers: res.headers });
	}
	return res;
};
