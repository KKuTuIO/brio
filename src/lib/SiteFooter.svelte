<script lang="ts">
	import FooterSocial from './FooterSocial.svelte';
	import type { Site } from './server/site';

	let { site, wide }: { site: Pick<Site, 'sitename' | 'footer' | 'poweredBy'>; wide: boolean } = $props();
	let open = $state(false);
	const inner = $derived(wide ? '' : 'max-w-[1400px]');
</script>

<footer class="mt-6 border-t text-xs" style="background: var(--kk-surface); border-color: var(--kk-line); color: var(--kk-muted)">
	<FooterSocial />
	<div class="mx-auto {inner} px-4 py-4 pr-16 sm:px-5 sm:pr-16">
		<!-- 위키 쪽: 미디어위키가 알려 주는 방침·소개 링크와 엔진 표기 -->
		<div class="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
			<span class="font-bold" style="color: var(--kk-text)">{site.sitename}</span>
			{#each site.footer as f (f.href)}<a class="hover:underline" style="color: var(--kk-blue)" href={f.href} target={f.external ? '_blank' : undefined} rel={f.external ? 'noopener' : undefined}>{f.label}</a>{/each}
			{#if site.poweredBy}
				<!-- 엔진 배지는 어두운 색이라 다크 모드에서 묻힌다. 흰 받침 위에 원래 비율로 둔다. -->
				<a class="ml-auto inline-flex items-center rounded-lg bg-white p-1" href={site.poweredBy.href} target="_blank" rel="noopener"><img class="h-[31px] w-auto max-w-[88px]" src={site.poweredBy.src} alt={site.poweredBy.alt} loading="lazy" /></a>
			{/if}
		</div>

		<!-- 끄투리오 공통 -->
		<div class="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t pt-3" style="border-color: var(--kk-line)">
			<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
				<span>&copy; 주식회사 큐브시티, 모든 권리 보유.</span>
				<nav class="flex flex-wrap gap-x-4 font-bold [&_a:hover]:text-(--kk-accent-strong)" style="color: var(--kk-text)" aria-label="약관">
					<a target="_blank" rel="noopener" href="https://cs.kkutu.io/terms">이용약관</a>
					<a target="_blank" rel="noopener" href="https://cs.kkutu.io/operation">운영정책</a>
					<a target="_blank" rel="noopener" href="https://cs.kkutu.io/privacy-policy">개인정보처리방침</a>
				</nav>
			</div>
			<button type="button" class="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold hover:bg-(--kk-surface-2)" aria-expanded={open} aria-controls="footer-more" onclick={() => (open = !open)}>
				사업자 정보<span class="material-symbols-outlined transition-transform {open ? 'rotate-180' : ''}" style="font-size:18px" aria-hidden="true">expand_more</span>
			</button>
		</div>
		{#if open}
			<div id="footer-more" class="mt-3 flex flex-col gap-4 border-t pt-3 md:flex-row md:items-end md:justify-between" style="border-color: var(--kk-line)">
				<div class="leading-5">
					<a href="https://cube.city" target="_blank" rel="noopener" class="mb-2 inline-flex"><img src="https://cdn.kkutu.io/img/front/CubeCity.png" class="h-6" alt="CubeCity" referrerpolicy="no-referrer" /></a>
					<div class="flex gap-x-4 font-bold" style="color: var(--kk-text)">
						<a target="_blank" rel="noopener" href="https://cs.kkutu.io/license">저작권 안내</a>
						<a target="_blank" rel="noopener" href="https://support.kkutu.io">고객센터</a>
					</div>
					<div class="mt-2 flex flex-col gap-x-3 lg:flex-row">
						<span>상호명: 주식회사 큐브시티 (CubeCity Co., Ltd.)</span>
						<span>대표자: 김도훈</span>
						<span>개인정보관리책임자: 김도훈</span>
					</div>
					<div class="flex flex-col gap-x-3 lg:flex-row">
						<span>주소: 서울특별시 양천구 목동동로 411, 2004호 (목동, 부영그린타운3차)</span>
						<span>통신판매업신고번호: 제2024-서울양천-1207호</span>
					</div>
					<div class="flex items-center gap-x-2">
						<span>사업자등록번호: 473-86-03330</span>
						<a href="http://www.ftc.go.kr/bizCommPop.do?wrkr_no=4738603330" target="_blank" rel="noopener" class="rounded-md border px-1.5 font-bold" style="border-color: var(--kk-line); background: var(--kk-surface-2)">사업자정보조회</a>
					</div>
					<div class="mt-1">끄투리오는 주식회사 큐브시티의 상표입니다.</div>
				</div>
			</div>
		{/if}
	</div>
</footer>
