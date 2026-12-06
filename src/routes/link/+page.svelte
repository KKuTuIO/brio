<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { replaceState } from '$app/navigation';
	import { continueLink, linkState, startLink, ui, type LinkState } from '$lib/session.svelte';

	type View = LinkState | 'loading' | 'done' | 'error';
	let view = $state<View>('loading');
	let error = $state('');
	let busy = $state(false);

	async function load() {
		view = 'loading';
		error = '';
		try {
			view = await linkState();
		} catch (err) {
			error = (err as Error).message;
			view = 'error';
		}
	}

	onMount(async () => {
		// IdP에서 ?authAction=link-continue로 돌아오면 연결을 마무리한다.
		if (page.url.searchParams.get('authAction') === 'link-continue') {
			setTimeout(() => {
				try {
					replaceState('/link', page.state);
				} catch {}
			}, 0);
			try {
				await continueLink();
				view = 'done';
			} catch (err) {
				error = (err as Error).message;
				view = 'error';
			}
			return;
		}
		await load();
	});

	async function start() {
		busy = true;
		error = '';
		try {
			await startLink();
		} catch (err) {
			error = (err as Error).message;
			busy = false;
		}
	}
</script>

<svelte:head><title>끄투리오 통합 계정 연결 - {page.data.site.sitename}</title></svelte:head>

<article class="kk-card mx-auto max-w-xl p-5 sm:p-8">
	<h1 class="text-[2rem] leading-tight font-extrabold">끄투리오 통합 계정 연결</h1>
	{#if view === 'loading'}
		<div class="mt-6 flex flex-col gap-3" role="status" aria-label="불러오는 중">{#each [100, 70] as w}<div class="kk-skeleton h-6" style="width: {w}%"></div>{/each}</div>
	{:else if view === 'done'}
		<p class="mt-5">끄투리오 통합 계정이 본 리오위키 계정에 연결됐어요. 앞으로는 <b>끄투리오 통합 계정으로 로그인</b>을 눌러 로그인할 수 있어요.</p>
		<a class="kk-btn kk-btn-primary mt-6" href="/">처음으로</a>
	{:else if view === 'linked'}
		<p class="mt-5">본 리오위키 계정은 이미 끄투리오 통합 계정과 연결되어 있어요.</p>
	{:else if view === 'anon'}
		<p class="mt-5">기존 리오위키 계정으로 로그인한 뒤에 끄투리오 통합 계정을 연결할 수 있어요.</p>
		<button type="button" class="kk-btn kk-btn-primary mt-6" onclick={() => (ui.loginOpen = true)}>로그인</button>
	{:else if view === 'reauth'}
		<p class="mt-5">계정 보호를 위해 연결하기 전에 비밀번호를 한 번 더 확인해요.</p>
		<a class="kk-btn kk-btn-primary mt-6" href="/w/Special:UserLogin?force=LinkAccounts&returnto=Special:LinkAccounts">비밀번호 확인</a>
	{:else if view === 'ready'}
		<p class="mt-5">본 리오위키 계정에 끄투리오 통합 계정을 연결해요. 기여 기록과 권한, 주시 문서는 연결한 뒤에도 그대로 유지돼요.</p>
		<ul class="mt-4 list-disc space-y-1 pl-5 text-sm" style="color: var(--kk-muted)">
			<li>연결하려면 끄투리오 통합 계정에 인증된 전자 메일 주소가 필요해요.</li>
			<li>연결 시 리오위키에 등록된 전자 메일 주소가 끄투리오 계정에 등록된 주소로 변경돼요.</li>
			<li>연결한 뒤에도 기존 비밀번호로 계속 로그인할 수 있어요.</li>
		</ul>
		{#if error}<p role="alert" class="alert mt-4 font-bold" style="background: var(--kk-danger-soft); color: var(--kk-danger)">{error}</p>{/if}
		<button type="button" class="kk-btn kk-btn-primary mt-6 h-11" disabled={busy} onclick={start}>{busy ? '이동 중…' : '끄투리오 통합 계정 연결'}</button>
	{:else}
		<p role="alert" class="alert mt-5 font-bold" style="background: var(--kk-danger-soft); color: var(--kk-danger)">{error || '계정 연결을 완료하지 못했어요. 잠시 후 다시 시도해 주세요.'}</p>
		<button type="button" class="kk-btn mt-6" onclick={load}>다시 시도</button>
	{/if}
</article>
