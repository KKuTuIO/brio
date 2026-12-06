<script lang="ts">
	import { page } from '$app/state';
	import { afterNavigate, replaceState } from '$app/navigation';
	import { continueLogin, login, loginWithKkutuio, returnUrl, ui } from './session.svelte';
	const open = $derived(ui.loginOpen);
	let username = $state('');
	let password = $state('');
	let busy = $state(false);
	let idpBusy = $state(false);
	let error = $state('');
	let dlg: HTMLDialogElement | undefined = $state();

	// 처음 오는 사람은 인증 뒤에 위키에서 쓸 이름을 정해야 한다.
	let step = $state<'login' | 'choose'>('login');
	let wikiName = $state('');

	function enterChoose() {
		step = 'choose';
		error = '';
		ui.loginOpen = true;
	}
	function reset() {
		step = 'login';
		wikiName = '';
		ui.loginOpen = false;
	}

	// 통합 계정 인증에서 돌아온 경우를 처리한다. 서버가 /?login_error=…로 보낸 실패는 사유를 보여 주고,
	// ?authAction=login-continue로 돌아오면 로그인을 마무리한다(처음이면 이름 정하기).
	afterNavigate(({ type }) => {
		if (type !== 'enter') return;
		const q = page.url.searchParams;
		const failed = q.get('login_error');
		const resume = q.get('authAction') === 'login-continue';
		if (!failed && !resume) return;
		const clean = new URL(returnUrl());
		setTimeout(async () => {
			try {
				replaceState(clean.pathname + clean.search + location.hash, page.state);
			} catch {}
			if (failed) {
				error = failed;
				ui.loginOpen = true;
				return;
			}
			try {
				const r = await continueLogin();
				if (r.status === 'UI') enterChoose();
			} catch (err) {
				error = (err as Error).message;
				ui.loginOpen = true;
			}
		}, 0);
	});

	$effect(() => {
		if (!dlg) return;
		if (open && !dlg.open) dlg.showModal();
		if (!open && dlg.open) dlg.close();
	});

	async function idp() {
		idpBusy = true;
		error = '';
		try {
			await loginWithKkutuio();
		} catch (err) {
			error = (err as Error).message;
			idpBusy = false;
		}
	}

	async function choose(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		error = '';
		try {
			const r = await continueLogin({ kkutuWikiName: wikiName.trim() });
			if (r.status === 'UI') {
				error = r.message;
			} else {
				reset();
			}
		} catch (err) {
			// 인증 흐름이 끝났거나 만료됐다. 처음부터 다시 하게 한다.
			step = 'login';
			error = (err as Error).message;
		} finally {
			busy = false;
		}
	}

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		error = '';
		try {
			await login(username, password);
			password = '';
			ui.loginOpen = false;
		} catch (err) {
			error = (err as Error).message;
		} finally {
			busy = false;
		}
	}
</script>

<dialog bind:this={dlg} onclose={() => (ui.loginOpen = false)} class="kk-card m-auto w-[min(92vw,24rem)] p-0 backdrop:bg-black/50" style="color: var(--kk-text)">
	{#if step === 'choose'}
		<form onsubmit={choose} class="flex flex-col gap-3 p-6">
			<h2 class="text-lg font-extrabold">사용자 이름 정하기</h2>
			<p class="text-sm" style="color: var(--kk-muted)">끄투리오 통합 계정 인증이 완료됐어요. 리오위키에서 사용할 사용자 이름을 정해 주세요.</p>
			<label class="flex flex-col gap-1 text-sm font-bold">
				사용자 이름
				<input class="kk-input h-11 px-3 text-base font-normal" bind:value={wikiName} autocomplete="username" maxlength="255" required />
			</label>
			{#if error}<p role="alert" class="rounded-lg px-3 py-2 text-sm font-bold" style="background: var(--kk-danger-soft); color: var(--kk-danger)">{error}</p>{/if}
			<p class="text-sm" style="color: var(--kk-muted)">이미 리오위키 계정이 있다면 새로 만들지 말고, 취소한 뒤 기존 계정으로 로그인해서 <a class="font-bold" style="color: var(--kk-blue)" href="/link" onclick={reset}>계정 연결</a>을 진행해 주세요.</p>
			<div class="mt-1 flex justify-end gap-2">
				<button type="button" class="kk-btn" onclick={reset}>취소</button>
				<button class="kk-btn kk-btn-primary" disabled={busy || !wikiName.trim()}>{busy ? '확인 중…' : '가입 완료'}</button>
			</div>
		</form>
	{:else}
	<div class="flex flex-col gap-3 p-6">
		<h2 class="text-lg font-extrabold">로그인</h2>
		<button type="button" class="kk-btn kk-btn-primary h-11" disabled={idpBusy || busy} onclick={idp}>{idpBusy ? '이동 중…' : '끄투리오 통합 계정으로 로그인'}</button>
		<details class="text-sm">
			<summary class="cursor-pointer font-bold" style="color: var(--kk-muted)">기존 리오위키 계정으로 로그인</summary>
			<form onsubmit={submit} class="mt-3 flex flex-col gap-3">
				<label class="flex flex-col gap-1 text-sm font-bold">
					사용자 이름
					<input class="kk-input h-11 px-3 text-base font-normal" bind:value={username} autocomplete="username" required />
				</label>
				<label class="flex flex-col gap-1 text-sm font-bold">
					비밀번호
					<input class="kk-input h-11 px-3 text-base font-normal" type="password" bind:value={password} autocomplete="current-password" required />
				</label>
				<div class="flex items-center justify-between">
					<a class="font-bold" style="color: var(--kk-blue)" href="/w/Special:PasswordReset" data-sveltekit-reload onclick={() => (ui.loginOpen = false)}>비밀번호 찾기</a>
					<button class="kk-btn" disabled={busy || idpBusy}>{busy ? '확인 중…' : '로그인'}</button>
				</div>
			</form>
		</details>
		{#if error}<p role="alert" class="rounded-lg px-3 py-2 text-sm font-bold" style="background: var(--kk-danger-soft); color: var(--kk-danger)">{error}</p>{/if}
		<div class="mt-1 flex justify-end">
			<button type="button" class="kk-btn" onclick={() => (ui.loginOpen = false)}>취소</button>
		</div>
	</div>
	{/if}
</dialog>
