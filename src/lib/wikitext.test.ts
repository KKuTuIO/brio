import { describe, expect, it } from 'vitest';
import { articlePath, editPath, euro, localizeLinks, plainMessage, rewriteLinks } from './wikitext';

describe('rewriteLinks', () => {
	it('sends red links and section edits to our editor', () => {
		const html = '<a href="/index.php?title=%EB%81%84%ED%88%AC&amp;action=edit&amp;redlink=1" class="new">x</a><a href="/index.php?title=A&amp;action=edit&amp;section=2">e</a>';
		const out = rewriteLinks(html);
		expect(out).toContain('href="/edit/%EB%81%84%ED%88%AC"');
		expect(out).toContain('href="/edit/A?section=2"');
	});
	it('maps history and plain title links, leaves others', () => {
		expect(rewriteLinks('<a href="/index.php?title=A_b&amp;action=history">h</a>')).toContain('/history/A_b');
		expect(rewriteLinks('<a href="/index.php?title=Special:RecentChanges">r</a>')).toContain('/w/Special%3ARecentChanges');
		const keep = '<a href="/index.php?title=A&amp;oldid=3">o</a>';
		expect(rewriteLinks(keep)).toBe(keep);
	});
});
describe('paths', () => {
	it('keeps slashes, encodes the rest', () => {
		expect(articlePath('가 나/다')).toBe('/w/%EA%B0%80_%EB%82%98/%EB%8B%A4');
		expect(editPath('A', 3)).toBe('/edit/A?section=3');
	});
});

describe('backend host links in previews', () => {
	const hosts = ['app.kkutu.wiki'];
	it('turns backend absolute and protocol-relative links into local paths', () => {
		expect(localizeLinks('<a href="https://app.kkutu.wiki/w/%EB%8C%80%EB%AC%B8">a</a>', hosts)).toBe('<a href="/w/%EB%8C%80%EB%AC%B8">a</a>');
		expect(localizeLinks('<a href="//app.kkutu.wiki/w/A">a</a><img src="https://app.kkutu.wiki/images/x.png">', hosts)).toBe('<a href="/w/A">a</a><img src="/images/x.png">');
		expect(localizeLinks('<a href="https://APP.kkutu.wiki:443">a</a>', hosts)).toBe('<a href="/">a</a>');
	});
	it('leaves other hosts alone', () => {
		const keep = '<a href="https://kkutu.io/oauth">a</a><a href="https://app.kkutu.wiki.evil.test/w/A">b</a>';
		expect(localizeLinks(keep, hosts)).toBe(keep);
	});
	it('sends redlinks and edit/history short links to our screens', () => {
		const out = rewriteLinks('<a href="https://app.kkutu.wiki/w/%EC%97%86%EB%8A%94?action=edit&amp;redlink=1">r</a><a href="https://app.kkutu.wiki/index.php?title=A&amp;action=edit">e</a><a href="/w/A_b?action=history">h</a><a href="/w/A?useskin=x">k</a>', hosts);
		expect(out).toContain('href="/edit/%EC%97%86%EB%8A%94"');
		expect(out).toContain('href="/edit/A"');
		expect(out).toContain('href="/history/A_b"');
		expect(out).toContain('href="/w/A?useskin=x"');
	});
});

describe('plainMessage', () => {
	it('keeps only the text of wiki links and markup', () => {
		expect(plainMessage('이미 있다면 [[Special:LinkAccounts|계정 연결]]을 이용하세요.')).toBe('이미 있다면 계정 연결을 이용하세요.');
		expect(plainMessage("[[대문]] '''굵게''' <b>태그</b>")).toBe('대문 굵게 태그');
		expect(plainMessage(undefined)).toBe('');
	});
});

describe('euro', () => {
	it('picks 로/으로 by the final consonant', () => {
		expect(euro('위키 문법')).toBe('으로');
		expect(euro('도움말')).toBe('로');
		expect(euro('끄투')).toBe('로');
		expect(euro('리오위키 ')).toBe('로');
		expect(euro('KKuTu')).toBe('(으)로');
		expect(euro('')).toBe('(으)로');
	});
});
