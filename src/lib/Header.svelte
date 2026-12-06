<script lang="ts">
	import SearchBox from './SearchBox.svelte';
	import NotificationBell from './NotificationBell.svelte';
	import { session, logout, toggleTheme, toggleWide, isDark, ui } from './session.svelte';
	import { articlePath } from './wikitext';
	import { userPage } from './ns';
	import { identiconUrl } from './identicon';
	import { page } from '$app/state';
	let avatarFailed = $state(false);
	const avatarSrc = $derived(!session.avatar || avatarFailed ? identiconUrl(session.name) : session.avatar);
	import type { NavItem } from './navbar';
	import type { Namespaces } from './ns';

	let { sitename, navbar, ns, specialNames }: { sitename: string; navbar: NavItem[]; ns: Namespaces; specialNames: string[] } = $props();
	let userMenu = $state(false);
	let dark = $state(false);
	let openGroup = $state<number | null>(null);

	function outside(node: HTMLElement, fn: () => void) {
		const on = (e: Event) => !node.contains(e.target as Node) && fn();
		document.addEventListener('pointerdown', on);
		return { destroy: () => document.removeEventListener('pointerdown', on) };
	}
	const item = 'flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-(--kk-accent-soft)';
	// KKuTu-Web 헤더와 같은 팔레트. 현재 문서의 메뉴에는 이 색이 깔린다.
	const palette = ['#B0D2F3', '#D9FF82', '#FFC67F', '#BBBBBB'];
	const decodeHref = (href: string) => {
		try {
			return decodeURIComponent(href.split('?')[0]);
		} catch {
			return href;
		}
	};
	const cur = $derived(decodeHref(page.url.pathname));
</script>

<header class="relative z-40 border-b" style="background: var(--kk-surface); border-color: var(--kk-line); color: var(--kk-text)">
	<div class="mx-auto flex h-16 {ui.wide ? '' : 'max-w-[1400px]'} items-center gap-0.5 px-2 sm:gap-1 sm:px-5">
		<a href="/" class="mr-1 flex shrink-0 items-center gap-2 sm:mr-2" aria-label="{sitename} 홈">
			<!-- 심볼만 쓰고, 사이트 이름은 글자로 둔다. 다크 모드에서는 흰색 심볼. -->
			<img class="logo-light h-8" src="/brand/bi_main.svg" alt="" />
			<img class="logo-dark h-8" src="/brand/bi_white.svg" alt="" />
			<span class="hidden text-lg font-extrabold sm:inline">{sitename}</span>
		</a>
		<nav class="flex items-center" aria-label="위키">
			<a href="/recent" style:--c="#B0D2F3" aria-current={cur === '/recent' ? 'page' : undefined} class="nav-item inline-flex h-10 items-center gap-1.5 rounded-xl px-1.5 font-bold sm:px-2.5" aria-label="최근 변경"><span class="material-symbols-outlined" aria-hidden="true">history</span><span class="hidden lg:inline">최근 변경</span></a>
			<a href="/random" class="nav-item inline-flex h-10 items-center gap-1.5 rounded-xl px-1.5 font-bold sm:px-2.5" aria-label="임의 문서로" title="임의 문서로"><span class="material-symbols-outlined" aria-hidden="true">shuffle</span><span class="hidden lg:inline">임의 문서로</span></a>
			{#each navbar as g, gi (gi)}
				<div class="relative" use:outside={() => openGroup === gi && (openGroup = null)}>
					{#if g.children.length}
						<button style:--c={palette[(gi + 2) % palette.length]} class="nav-item inline-flex h-10 items-center rounded-xl px-1.5 font-bold sm:gap-1 sm:px-2.5" aria-expanded={openGroup === gi} onclick={() => (openGroup = openGroup === gi ? null : gi)} aria-label={g.display}>
							{#if g.iconFa}<i class={g.iconFa} aria-hidden="true"></i>{:else}<span class="material-symbols-outlined" aria-hidden="true">{g.icon}</span>{/if}<span class="hidden xl:inline">{g.display}</span><span class="material-symbols-outlined hidden sm:inline" style="font-size:18px" aria-hidden="true">arrow_drop_down</span>
						</button>
						{#if openGroup === gi}
							<div class="kk-card absolute top-11 left-0 z-50 flex w-56 flex-col p-1 text-sm font-bold shadow-lg" style="color: var(--kk-text)" role="menu">
								{#each g.children as c}
									<a role="menuitem" class={item} href={c.href ?? '#'} title={c.title} data-sveltekit-reload={c.external || c.reload ? '' : undefined} target={c.external ? '_blank' : undefined} rel={c.external ? 'noopener' : undefined} onclick={() => (openGroup = null)}>
										{#if c.iconFa}<i class="{c.iconFa} w-5 text-center" style="color: var(--kk-muted)" aria-hidden="true"></i>{:else}<span class="material-symbols-outlined" style="font-size:20px; color: var(--kk-muted)" aria-hidden="true">{c.icon}</span>{/if}{c.display}
									</a>
								{/each}
							</div>
						{/if}
					{:else if g.href}
						<a href={g.href} style:--c={palette[(gi + 2) % palette.length]} aria-current={g.href && !g.external && cur === decodeHref(g.href) ? 'page' : undefined} class="nav-item inline-flex h-10 items-center gap-1.5 rounded-xl px-1.5 font-bold sm:px-2.5" data-sveltekit-reload={g.external || g.reload ? '' : undefined} aria-label={g.display}>{#if g.iconFa}<i class={g.iconFa} aria-hidden="true"></i>{:else}<span class="material-symbols-outlined" aria-hidden="true">{g.icon}</span>{/if}<span class="hidden xl:inline">{g.display}</span></a>
					{/if}
				</div>
			{/each}
		</nav>

		<div class="ml-auto flex min-w-0 items-center gap-1.5">
			<SearchBox variant="desktop" />
			<NotificationBell {specialNames} />
			<div class="relative" use:outside={() => (userMenu = false)}>
				{#if !session.loaded}
					<div class="h-9 w-9 animate-pulse rounded-full bg-(--kk-surface-2)"></div>
				{:else}
					<button class="nav-item grid h-10 w-9 place-items-center rounded-xl sm:w-10" aria-expanded={userMenu} aria-label={session.anon ? '사용자 메뉴' : session.name + ' 메뉴'} onclick={() => { userMenu = !userMenu; dark = isDark(); }}>
						{#if session.anon}<span class="material-symbols-outlined" style="font-variation-settings:'FILL' 1" aria-hidden="true">person</span>{:else}<img class="size-9 rounded-md" src={avatarSrc} data-gravatar={session.avatar} onerror={() => (avatarFailed = true)} alt="" />{/if}
					</button>
					{#if userMenu}
						<div class="kk-card absolute top-11 right-0 z-50 flex w-60 flex-col p-1 text-sm font-bold shadow-lg" style="color: var(--kk-text)" role="menu">
							<div class="flex items-center gap-3 border-b px-3 py-2" style="border-color: var(--kk-line)">
								{#if !session.anon}<img class="size-10 shrink-0 rounded-md" src={avatarSrc} onerror={() => (avatarFailed = true)} alt="" />{/if}
								<div class="min-w-0">
									<p class="text-xs font-normal" style="color: var(--kk-muted)">{session.anon ? '아이피' : '사용자'}</p>
									<p class="truncate text-base font-extrabold">{session.name}</p>
								</div>
							</div>
							<button role="menuitem" class="{item} text-left" onclick={() => { userMenu = false; ui.settingsOpen = true; }}><span class="material-symbols-outlined" style="font-size:20px" aria-hidden="true">settings</span>설정</button>
							<button role="menuitem" class="{item} text-left" onclick={() => { toggleTheme(); dark = isDark(); }}><span class="material-symbols-outlined" style="font-size:20px" aria-hidden="true">{dark ? 'light_mode' : 'dark_mode'}</span>{dark ? '밝은 화면으로' : '어두운 화면으로'}</button>
							<button role="menuitem" class="{item} text-left" onclick={toggleWide}><span class="material-symbols-outlined" style="font-size:20px" aria-hidden="true">{ui.wide ? 'close_fullscreen' : 'open_in_full'}</span>{ui.wide ? '좁은 레이아웃으로' : '넓은 레이아웃으로'}</button>
							{#if !session.anon}
								<div class="my-1 border-t" style="border-color: var(--kk-line)"></div>
								<a role="menuitem" class={item} href="/w/Special:Preferences" data-sveltekit-reload onclick={() => (userMenu = false)}><span class="material-symbols-outlined" style="font-size:20px" aria-hidden="true">info</span>내 정보</a>
								<a role="menuitem" class={item} href={articlePath(userPage(session.name, ns))} onclick={() => (userMenu = false)}><span class="material-symbols-outlined" style="font-size:20px" aria-hidden="true">home_work</span>내 사용자 문서</a>
								<a role="menuitem" class={item} href="/w/Special:Watchlist" data-sveltekit-reload onclick={() => (userMenu = false)}><span class="material-symbols-outlined" style="font-size:20px" aria-hidden="true">book_2</span>내 주시 문서</a>
							{/if}
							<div class="my-1 border-t" style="border-color: var(--kk-line)"></div>
							<a role="menuitem" class={item} href="/w/Special:Contributions/{encodeURIComponent(session.name)}" data-sveltekit-reload onclick={() => (userMenu = false)}><span class="material-symbols-outlined" style="font-size:20px" aria-hidden="true">description</span>내 기여 목록</a>
							<div class="my-1 border-t" style="border-color: var(--kk-line)"></div>
							{#if session.anon}
								<button role="menuitem" class="{item} text-left" onclick={() => { userMenu = false; ui.loginOpen = true; }}><span class="material-symbols-outlined" style="font-size:20px" aria-hidden="true">login</span>로그인</button>
							{:else}
								<button role="menuitem" class="{item} text-left" onclick={() => { userMenu = false; logout(); }}><span class="material-symbols-outlined" style="font-size:20px" aria-hidden="true">logout</span>로그아웃</button>
							{/if}
						</div>
					{/if}
				{/if}
			</div>
		</div>
	</div>
	
	<SearchBox variant="mobile" />
</header>

<style>
	/* 로고는 라이트용과 다크용을 둘 다 두고 색 구성에 맞는 쪽만 보인다. */
	.logo-dark { display: none; }
	:global(:root[data-theme='dark']) .logo-light { display: none; }
	:global(:root[data-theme='dark']) .logo-dark { display: inline; }
	@media (prefers-color-scheme: dark) {
		:global(:root:not([data-theme='light'])) .logo-light { display: none; }
		:global(:root:not([data-theme='light'])) .logo-dark { display: inline; }
	}
</style>
