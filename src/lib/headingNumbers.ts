// 제목 번호를 미디어위키 목차와 같은 규칙으로 매긴다. 문서가 h3으로 시작해도 첫 제목이 "1."이 되고,
// h2 다음에 h4가 와도 "1.1."로 이어진다(깊이는 수준 값이 아니라 실제 중첩으로 센다).
export function headingNumbers(levels: number[]): string[] {
	const stack: number[] = [];
	const counts: number[] = [];
	return levels.map((level) => {
		while (stack.length && stack[stack.length - 1] >= level) stack.pop();
		const depth = stack.length;
		counts.length = depth + 1;
		counts[depth] = (counts[depth] ?? 0) + 1;
		stack.push(level);
		return counts.join('.') + '.';
	});
}
