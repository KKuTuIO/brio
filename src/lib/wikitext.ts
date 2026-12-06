
const enc = encodeURIComponent;

export function articlePath(title: string): string {
	return '/w/' + title.replace(/ /g, '_').split('/').map(enc).join('/');
}

export function editPath(title: string, section?: string | number | null): string {
	const base = '/edit/' + title.replace(/ /g, '_').split('/').map(enc).join('/');
	return section != null && section !== '' ? `${base}?section=${section}` : base;
}

// MediaWiki가 만든 절대 주소(https://app… 또는 //app…) 중 백엔드 호스트인 것을 이 사이트의 상대 경로로 바꾼다.
export function localizeLinks(html: string, hosts: string[]): string {
	const list = hosts.filter(Boolean).map((h) => h.toLowerCase());
	if (!list.length) return html;
	return html.replace(/\b(href|src|action)="(?:https?:)?\/\/([^/"?#:]+)(?::\d+)?((?:[/?#][^"]*)?)"/gi, (whole, attrName: string, host: string, rest: string) => {
		if (!list.includes(host.toLowerCase())) return whole;
		return `${attrName}="${rest.startsWith('/') ? rest : '/' + rest}"`;
	});
}

// 짧은 주소 형태(/w/문서?action=edit …)의 편집·역사 링크를 이 사이트의 화면으로 보낸다.
function rewriteShortLinks(html: string): string {
	return html.replace(/href="\/w\/([^"?#]*)\?([^"#]*)"/g, (whole, rawTitle: string, query: string) => {
		const q = new URLSearchParams(decodeHtml(query));
		let title: string;
		try {
			title = decodeURIComponent(rawTitle).replace(/_/g, ' ');
		} catch {
			return whole;
		}
		if (q.get('action') === 'edit') return `href="${attr(editPath(title, q.get('section')))}"`;
		if (q.get('action') === 'history') return `href="${attr('/history/' + title.replace(/ /g, '_').split('/').map(enc).join('/'))}"`;
		return whole;
	});
}

export function rewriteLinks(html: string, hosts: string[] = []): string {
	return rewriteShortLinks(localizeLinks(html, hosts)).replace(/href="(\/index\.php\?[^"]*)"/g, (whole, href: string) => {
		const q = new URLSearchParams(decodeHtml(href).split('?')[1] ?? '');
		const title = q.get('title');
		if (!title) return whole;
		if (q.get('action') === 'edit') return `href="${attr(editPath(title, q.get('section')))}"`;
		if (q.get('action') === 'history') return `href="${attr('/history/' + title.replace(/ /g, '_').split('/').map(enc).join('/'))}"`;
		if (!q.get('action') && !q.get('oldid') && !q.get('diff')) return `href="${attr(articlePath(title))}"`;
		return whole;
	});
}

function decodeHtml(s: string): string {
	return s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
}
function attr(s: string): string {
	return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

export type Section = { toclevel: number; level: string; line: string; number: string; index: string; anchor: string };

export function tocOf(sections: Section[]): Section[] {
	return sections.filter((s) => !s.index.startsWith('T-') && s.index !== '');
}

// 위키 메시지는 [[문서|글자]] 같은 위키 문법이 섞여 있어, 화면에는 글자만 보여 준다.
export function plainMessage(m: unknown): string {
	return String(m ?? '')
		.replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, '$2')
		.replace(/\[\[([^\]]*)\]\]/g, '$1')
		.replace(/'{2,}/g, '')
		.replace(/<[^>]+>/g, '')
		.trim();
}

// 가변 값(문서 이름 등) 뒤에 붙는 방향 조사. 받침이 없거나 ㄹ이면 '로', 있으면 '으로'. 한글이 아니면 '(으)로'.
export function euro(word: string): string {
	const c = [...word.trim()].pop()?.charCodeAt(0) ?? 0;
	if (c < 0xac00 || c > 0xd7a3) return '(으)로';
	const jong = (c - 0xac00) % 28;
	return jong === 0 || jong === 8 ? '로' : '으로';
}
