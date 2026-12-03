<script lang="ts">
	import { page } from '$app/state';
	import { afterNavigate, replaceState } from '$app/navigation';
	import { login, loginWithKkutuio, ui } from './session.svelte';
	const open = $derived(ui.loginOpen);
	let username = $state('');
	let password = $state('');
	let busy = $state(false);
	let idpBusy = $state(false);
	let error = $state('');
	let dlg: HTMLDialogElement | undefined = $state();

	// 통합 계정 로그인이 실패하면 서버가 /?login_error=…로 돌려보낸다. 모달을 다시 열어 사유를 보여 준다.
	afterNavigate(({ type }) => {
		if (type !== 'enter') return;
		const msg = page.url.searchParams.get('login_error');
		if (!msg) return;
		error = msg;
		ui.loginOpen = true;
		const u = new URL(page.url);
		u.searchParams.delete('login_error');
		setTimeout(() => {
			try {
				replaceState(u.pathname + u.search + u.hash, page.state);
			} catch {}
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
	<div class="flex flex-col gap-3 p-6">
		<h2 class="text-lg font-extrabold">로그인</h2>
		<button type="button" class="kk-btn kk-btn-primary h-11" disabled={idpBusy || busy} onclick={idp}>{idpBusy ? '이동 중…' : '끄투리오 계정으로 로그인'}</button>
		<details class="text-sm">
			<summary class="cursor-pointer font-bold" style="color: var(--kk-muted)">위키 계정으로 로그인</summary>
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
					<a class="font-bold" style="color: var(--kk-blue)" href="/w/Special:PasswordReset" data-sveltekit-reload onclick={() => (ui.loginOpen = false)}>계정 찾기</a>
					<button class="kk-btn" disabled={busy || idpBusy}>{busy ? '확인 중…' : '로그인'}</button>
				</div>
			</form>
		</details>
		{#if error}<p role="alert" class="rounded-lg px-3 py-2 text-sm font-bold" style="background: var(--kk-danger-soft); color: var(--kk-danger)">{error}</p>{/if}
		<div class="mt-1 flex justify-end">
			<button type="button" class="kk-btn" onclick={() => (ui.loginOpen = false)}>취소</button>
		</div>
	</div>
</dialog>
