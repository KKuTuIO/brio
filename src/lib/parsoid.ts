// MediaWiki 1.47의 기본 렌더러(Parsoid)가 붙이는 군살을 걷어 내고, brio에서 쓸 수 없는 링크를 정리한다.
// 순수 함수라 서버·클라이언트·테스트 어디서든 쓴다.

const AUTO_ID = /\sid="mw[A-Za-z0-9_-]{2,5}"/;

export function tidyParsoid(html: string): string {
	let out = html
		// 편집기용 메타데이터(JSON). 화면에는 필요 없고 크기만 크다.
		.replace(/\sdata-mw=(?:'[^']*'|"[^"]*")/g, '')
		.replace(/\sabout="#mwt\d+"/g, '')
		// 문단 편집의 VisualEditor 링크와 구분선. brio는 자체 편집기만 쓰므로 둘 다 지운다.
		.replace(/<a\b[^>]*class="[^"]*mw-editsection-visualeditor[^"]*"[^>]*>[\s\S]*?<\/a>/g, '')
		.replace(/<span class="mw-editsection-divider"[^>]*>[^<]*<\/span>/g, '')
		// 남은 링크가 문단 편집이다. 위키 문서의 "원본 편집"이라는 이름은 이 사이트에서는 그냥 "편집".
		.replace(/(<a\b[^>]*title="문단의 원본 코드 편집[^"]*"[^>]*>(?:<span>)?)원본 편집(<\/)/g, '$1편집$2');
	// Parsoid가 요소마다 붙이는 자동 id(mwFg 등). 제목(h1~h6)의 id는 문단 앵커라 남긴다.
	out = out.replace(/<([a-z][\w-]*)\b([^<>]*)>/g, (tag, name: string, attrs: string) => {
		if (/^h[1-6]$/i.test(name) || !AUTO_ID.test(attrs)) return tag;
		return `<${name}${attrs.replace(AUTO_ID, '')}>`;
	});
	return out;
}
