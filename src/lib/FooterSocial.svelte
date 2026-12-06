<script lang="ts">
	// 푸터 맨 위의 공식 채널 띠. KKuTu-Web 푸터와 같은 구성이다. 평소엔 중립색, hover/focus 하면 각 서비스의 브랜드색으로 채워진다.
	// 색상: Discord #5865F2 · YouTube #FF0000 · 네이버 그린 #03C75A · 끄투리오 #3553A0 · GitHub #24292f.
	// 이 사이트가 리오위키이므로 리오위키 자리에는 끄투리오(kkutu.io)를 둔다. 맨 오른쪽은 Brio 소스 저장소.
	const links = [
		{ label: '공식카페', href: 'https://cafe.naver.com/kkutuio', color: '#03C75A', kind: 'cafe' },
		{ label: 'Discord', href: 'https://discord.gg/kkutuio-395143193114705920', color: '#5865F2', kind: 'fa', icon: 'fab fa-discord' },
		{ label: 'YouTube', href: 'https://youtube.com/@KKuTuIO', color: '#FF0000', kind: 'fa', icon: 'fab fa-youtube' },
		{ label: '끄투리오', href: 'https://kkutu.io', color: '#3553A0', kind: 'bi' },
		{ label: 'Brio 소스 코드', href: 'https://github.com/KKuTuIO/brio', color: '#24292f', kind: 'github' }
	];
</script>

<nav class="border-b bg-(--kk-surface-2)" style="border-color: var(--kk-line)" aria-label="끄투리오 공식 채널">
	<ul class="mx-auto flex max-w-screen-xl items-center justify-center gap-3 px-4 py-5 lg:px-8">
		{#each links as l (l.label)}
			<li>
				<a
					href={l.href}
					target={l.href.startsWith('http') ? '_blank' : undefined}
					rel={l.href.startsWith('http') ? 'noopener' : undefined}
					aria-label={l.label}
					title={l.label}
					style:--c={l.color}
					data-kind={l.kind}
					class="group grid size-12 place-items-center rounded-full border border-(color:--kk-line) bg-(--kk-surface) text-xl text-(color:--kk-muted) transition hover:-translate-y-0.5 hover:border-transparent hover:bg-(--c) hover:text-white focus-visible:border-transparent focus-visible:bg-(--c) focus-visible:text-white"
				>
					{#if l.kind === 'fa'}
						<i class={l.icon} aria-hidden="true"></i>
					{:else if l.kind === 'cafe'}
						<svg class="size-7" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
							<path fill-rule="evenodd" clip-rule="evenodd" d="M16.16 12.025H11.68c.12-2.476 2.182-4.447 4.708-4.447h4.482c-.12 2.477-2.182 4.447-4.709 4.447z" />
							<path d="M8.211 14.545c0-.483.393-.876.876-.876h12.439c.484 0 .876.393.876.876V18.4a7.095 7.095 0 11-14.19 0v-3.854z" />
							<path fill="none" stroke="currentColor" stroke-width="1.263" d="M21.852 14.3h1.34a2.916 2.916 0 010 5.833h-1.34V14.3z" />
						</svg>
					{:else if l.kind === 'github'}
						<!-- GitHub Octicons mark-github (MIT, https://github.com/primer/octicons) -->
						<svg class="size-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M10.226 17.284c-2.965-.36-5.054-2.493-5.054-5.256 0-1.123.404-2.336 1.078-3.144-.292-.741-.247-2.314.09-2.965.898-.112 2.111.36 2.83 1.01.853-.269 1.752-.404 2.853-.404 1.1 0 1.999.135 2.807.382.696-.629 1.932-1.1 2.83-.988.315.606.36 2.179.067 2.942.72.854 1.101 2 1.101 3.167 0 2.763-2.089 4.852-5.098 5.234.763.494 1.28 1.572 1.28 2.807v2.336c0 .674.561 1.056 1.235.786 4.066-1.55 7.255-5.615 7.255-10.646C23.5 6.188 18.334 1 11.978 1 5.62 1 .5 6.188.5 12.545c0 4.986 3.167 9.12 7.435 10.669.606.225 1.19-.18 1.19-.786V20.63a2.9 2.9 0 0 1-1.078.224c-1.483 0-2.359-.808-2.987-2.313-.247-.607-.517-.966-1.034-1.033-.27-.023-.359-.135-.359-.27 0-.27.45-.471.898-.471.652 0 1.213.404 1.797 1.235.45.651.921.943 1.483.943.561 0 .92-.202 1.437-.719.382-.381.674-.718.944-.943" /></svg>
					{:else}
						<span class="bi" aria-hidden="true"></span>
					{/if}
				</a>
			</li>
		{/each}
	</ul>
</nav>

<style>
	/* 끄투리오 심볼. 다른 아이콘과 같은 currentColor를 쓰도록 마스크로 그려서, 어느 색 구성에서도 톤이 같다. */
	.bi {
		display: block;
		width: 1.7rem;
		height: 1.3rem;
		background-color: currentColor;
		-webkit-mask: url('/brand/bi_white.svg') center / contain no-repeat;
		mask: url('/brand/bi_white.svg') center / contain no-repeat;
	}

	/* GitHub의 검정은 다크 배경과 구분이 안 되어 한 단계 밝게 쓴다. */
	:global(:root[data-theme='dark']) a[data-kind='github'] { --c: #4b5563 !important; }
	@media (prefers-color-scheme: dark) {
		:global(:root:not([data-theme='light'])) a[data-kind='github'] { --c: #4b5563 !important; }
	}
</style>
