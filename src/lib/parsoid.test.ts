import { describe, expect, it } from 'vitest';
import { tidyParsoid } from './parsoid';
import { headingNumbers } from './headingNumbers';

describe('tidyParsoid', () => {
	it('drops editor metadata and automatic ids but keeps real anchors', () => {
		const html = `<div class="mw-heading mw-heading2"><h2 id="mwAB">제목</h2></div><sup about="#mwt2" class="mw-ref reference" id="cite_ref-1" data-mw='{"name":"ref","body":{"id":"x>y"}}'><a href="#cite_note-1" id="mwFg">[1]</a></sup><li id="mw-reference-text-cite_note-1">각주</li>`;
		const out = tidyParsoid(html);
		expect(out).not.toMatch(/data-mw=|about="#mwt|id="mwFg"/);
		expect(out).toContain('<h2 id="mwAB">');
		expect(out).toContain('id="cite_ref-1"');
		expect(out).toContain('id="mw-reference-text-cite_note-1"');
		expect(out).toContain('<a href="#cite_note-1">[1]</a>');
	});
	it('removes the VisualEditor section link and renames the source link (real MediaWiki 1.47 markup)', () => {
		const html = '<span class="mw-editsection"><span class="mw-editsection-bracket">[</span><a href="/index.php?title=A&amp;veaction=edit&amp;section=1" title="문단 편집: A" class="mw-editsection-visualeditor"><span>편집</span></a><span class="mw-editsection-divider"> | </span><a href="/index.php?title=A&amp;action=edit&amp;section=1" title="문단의 원본 코드 편집: A"><span>원본 편집</span></a><span class="mw-editsection-bracket">]</span></span>';
		const out = tidyParsoid(html);
		expect(out).not.toContain('veaction');
		expect(out).not.toContain('mw-editsection-divider');
		expect(out).toContain('title="문단의 원본 코드 편집: A"><span>편집</span></a>');
		expect(out).not.toContain('원본 편집');
	});
	it('leaves ordinary content alone', () => {
		const html = '<p>원본 편집은 본문에서 그냥 글자예요. <a href="/w/A">A</a></p>';
		expect(tidyParsoid(html)).toBe(html);
	});
});

describe('headingNumbers', () => {
	it('numbers like the MediaWiki TOC', () => {
		expect(headingNumbers([2, 3, 3, 2, 4, 2])).toEqual(['1.', '1.1.', '1.2.', '2.', '2.1.', '3.']);
	});
	it('starts at 1 even when the first heading is h3', () => {
		expect(headingNumbers([3, 3, 2, 3])).toEqual(['1.', '2.', '3.', '3.1.']);
	});
	it('resets children when a shallower heading comes back', () => {
		expect(headingNumbers([2, 3, 4, 2, 3])).toEqual(['1.', '1.1.', '1.1.1.', '2.', '2.1.']);
	});
});
