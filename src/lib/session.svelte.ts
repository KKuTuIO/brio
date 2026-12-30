import { browser } from '$app/environment';
import { purge } from '$lib/wiki/mw';
import { invalidateAll } from '$app/navigation';
import { setPref } from './prefs.svelte';
import { avatarFor } from './gravatar';
import { plainMessage } from './wikitext';

type Info = { loaded: boolean; id: number; name: string; anon: boolean; rights: string[]; avatar: string };
export const session = $state<Info>({ loaded: false, id: 0, name: '', anon: true, rights: [], avatar: '' });

export const ui = $state<{ loginOpen: boolean; settingsOpen: boolean; wide: boolean; toc: { anchor: string; number: string; line: string; level: number }[] }>({ loginOpen: false, settingsOpen: false, wide: false, toc: [] });

export async function api(params: Record<string, string>, post = false): Promise<any> {
	const body = new URLSearchParams({ format: 'json', formatversion: '2', ...params });
	const res = await fetch(post ? '/api.php' : `/api.php?${body}`, post ? { method: 'POST', body, credentials: 'same-origin', cache: 'no-store', redirect: 'error' } : { credentials: 'same-origin', cache: 'no-store', redirect: 'error' });
	const json = await res.json();
	if (json.error) throw Object.assign(new Error(json.error.info), { code: json.error.code, data: json });
	return json;
}

export async function refreshSession() {
	if (!browser) return;
	try {
		const j = await api({ action: 'query', meta: 'userinfo', uiprop: 'rights|email' });
		const u = j.query.userinfo;
		Object.assign(session, { loaded: true, id: u.id, name: u.name, anon: !!u.anon, rights: u.rights ?? [], avatar: u.anon ? '' : await avatarFor(u.email, u.emailauthenticated) });
	} catch {
		session.loaded = true;
	}
}

export async function login(username: string, password: string): Promise<void> {
	const t = await api({ action: 'query', meta: 'tokens', type: 'login' });
	const r = await api(
		{ action: 'clientlogin', username, password, logintoken: t.query.tokens.logintoken, loginreturnurl: location.origin + '/' },
		true
	);
	const c = r.clientlogin;
	if (c.status !== 'PASS') throw new Error(plainMessage(c.message) || '로그인에 실패했어요. (' + c.status + ')');
	purge();
	await refreshSession();
	await invalidateAll();
}

// 끄투리오 통합 계정(IdP)으로 로그인한다. 위키가 알려 주는 인증 서버 주소로 이동하며, 돌아오면 /w/Special:KKuTuIOOIDCCallback이 처리한다.
export async function loginWithKkutuio(): Promise<void> {
	const t = await api({ action: 'query', meta: 'tokens', type: 'login' });
	const r = await api(
		{ action: 'clientlogin', kkutuOIDCLogin: '1', logintoken: t.query.tokens.logintoken, loginreturnurl: returnUrl() },
		true
	);
	const c = r.clientlogin;
	if (c.status === 'REDIRECT' && c.redirecttarget) {
		location.assign(c.redirecttarget);
		return new Promise(() => {});
	}
	throw new Error(plainMessage(c.message) || '끄투리오 로그인을 시작하지 못했어요. (' + c.status + ')');
}

// 로그인에 쓰고 남은 파라미터를 뺀 현재 주소. 남겨 두면 다시 시도할 때 겹쳐 붙는다.
export function returnUrl(): string {
	const u = new URL(location.href);
	u.searchParams.delete('authAction');
	u.searchParams.delete('login_error');
	u.hash = '';
	return u.href;
}

export type AuthStep = { status: 'PASS' } | { status: 'UI'; message: string };

// IdP에서 ?authAction=login-continue로 돌아오면 위키에 이어서 하라고 알려야 세션이 생긴다.
// 처음 오는 사람은 위키에서 쓸 이름을 받아야 해서 UI 응답이 오고, 이름을 담아 다시 부르면 된다.
export async function continueLogin(fields: Record<string, string> = {}): Promise<AuthStep> {
	const t = await api({ action: 'query', meta: 'tokens', type: 'login' });
	const r = await api({ action: 'clientlogin', logincontinue: '1', logintoken: t.query.tokens.logintoken, ...fields }, true);
	const c = r.clientlogin;
	if (c.status === 'UI') return { status: 'UI', message: plainMessage(c.message) };
	if (c.status !== 'PASS') throw new Error(plainMessage(c.message) || '끄투리오 로그인을 완료하지 못했어요. (' + c.status + ')');
	purge();
	await refreshSession();
	await invalidateAll();
	return { status: 'PASS' };
}

export type LinkState = 'anon' | 'linked' | 'reauth' | 'ready';

// 계정 연결 화면이 보여 줄 상태. 연결 버튼을 위키가 내주지 않으면 이미 연결된 계정이다.
export async function linkState(): Promise<LinkState> {
	const u = await api({ action: 'query', meta: 'userinfo' });
	if (u.query.userinfo.anon) return 'anon';
	const j = await api({ action: 'query', meta: 'authmanagerinfo', amirequestsfor: 'link', amisecuritysensitiveoperation: 'LinkAccounts' });
	const info = j.query.authmanagerinfo;
	const hasButton = (info.requests as any[]).some((q) => q.fields && 'kkutuOIDCLink' in q.fields);
	if (!hasButton) return 'linked';
	return info.securitysensitiveoperationstatus === 'ok' ? 'ready' : 'reauth';
}

export function linkReturnUrl(): string {
	return location.origin + '/link';
}

export async function startLink(): Promise<void> {
	const t = await api({ action: 'query', meta: 'tokens', type: 'csrf' });
	const r = await api({ action: 'linkaccount', kkutuOIDCLink: '1', linkreturnurl: linkReturnUrl(), linktoken: t.query.tokens.csrftoken }, true);
	const c = r.linkaccount;
	if (c.status === 'REDIRECT' && c.redirecttarget) {
		location.assign(c.redirecttarget);
		return new Promise(() => {});
	}
	throw new Error(plainMessage(c.message) || '계정 연결을 시작하지 못했어요. (' + c.status + ')');
}

export async function continueLink(): Promise<void> {
	const t = await api({ action: 'query', meta: 'tokens', type: 'csrf' });
	const r = await api({ action: 'linkaccount', linkcontinue: '1', linktoken: t.query.tokens.csrftoken }, true);
	const c = r.linkaccount;
	if (c.status !== 'PASS') throw new Error(plainMessage(c.message) || '계정 연결을 마치지 못했어요. (' + c.status + ')');
	await refreshSession();
}

export async function logout() {
	const t = await api({ action: 'query', meta: 'tokens', type: 'csrf' });
	await api({ action: 'logout', token: t.query.tokens.csrftoken }, true);
	purge();
	await refreshSession();
	await invalidateAll();
}

export function toggleTheme() {
	setPref('theme', isDark() ? 'light' : 'dark');
}

export function isDark(): boolean {
	const t = document.documentElement.dataset.theme;
	return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
}
export function toggleWide() {
	ui.wide = !ui.wide;
	try {
		localStorage.setItem('brio.wide', ui.wide ? '1' : '0');
	} catch {}
}
export function restoreWide() {
	try {
		ui.wide = localStorage.getItem('brio.wide') === '1';
	} catch {}
}
