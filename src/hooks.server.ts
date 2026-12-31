import type { Handle } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { mwProxy } from '$lib/server/mw';
import { loadSite } from '$lib/server/site';
import { embedSrc, SKIN, toShellPath } from '$lib/mwUrl';

const PASS = /^\/(?:api|index|load|rest|opensearch_desc)\.php$|^\/(?:images|resources|extensions|skins)\//;

// 끄투리오 통합 계정(IdP) 인증을 마치고 돌아오는 주소. 화면(iframe)에 그리지 않고 위키가 세션을 만든 뒤 보내는 곳으로 바로 이동시킨다.
const IDP_CALLBACK = /^\/w\/[^/:]+:KKuTuIOOIDCCallback$/i;

const IDP_FAIL = '끄투리오 로그인을 완료하지 못했어요. 잠시 후 다시 시도해 주세요.';
// 위키가 실패 때 돌려주는 페이지에서 안내 문구만 뽑는다.
function idpMessage(html: string): string {
	const m = html.match(/id="mw-content-text"[^>]*>([\s\S]*?)(?:<div class="printfooter|<div id="catlinks|<\/main>|<footer)/);
	const text = (m?.[1] ?? '')
		.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
		.replace(/<[^>]+>/g, ' ')
		.replace(/&nbsp;|&#160;/g, ' ')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#0?39;/g, "'")
		.replace(/&amp;/g, '&')
		.replace(/\s+/g, ' ')
		.trim();
	return (text || IDP_FAIL).slice(0, 300);
}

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
	// 특수 문서(올리기 등)의 폼은 문서 주소(/w/…)로 POST한다. 이 요청은 화면을 그리지 않고 위키로 넘긴다.
	if (PASS.test(pathname) || (event.request.method === 'POST' && pathname.startsWith('/w/'))) {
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
		if (idpCallback && (res.status < 300 || res.status >= 400)) {
			const failed = res.status >= 400 ? IDP_FAIL : idpMessage(await res.text());
			const h = new Headers({ location: '/?login_error=' + encodeURIComponent(failed), 'cache-control': 'no-store' });
			for (const c of res.headers.getSetCookie()) h.append('set-cookie', c);
			return new Response(null, { status: 302, headers: h });
		}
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
		// 화면(iframe) 안에서 다른 사이트(IdP 등)로 보내는 리다이렉트는 그 안에서 열 수 없다. 상위 창이 이동하도록 알린다.
		if (inFrame && res.status >= 300 && res.status < 400) {
			const to = res.headers.get('location');
			let off: URL | null = null;
			try {
				off = to ? new URL(to, event.url.origin) : null;
			} catch {}
			if (off && off.protocol === 'https:' && off.origin !== event.url.origin && off.host !== new URL(env.MW_ORIGIN ?? 'http://127.0.0.1:8080').host) {
				const out = new Headers({ 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
				for (const c of res.headers.getSetCookie()) out.append('set-cookie', c);
				const url = JSON.stringify(off.href).replace(/</g, '\\u003c');
				return new Response(`<!doctype html><meta charset="utf-8"><script>parent.postMessage({ brioNavigate: ${url} }, location.origin)</script>`, { status: 200, headers: out });
			}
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
