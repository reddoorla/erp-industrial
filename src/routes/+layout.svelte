<script lang="ts">
	// Not @prismicio/svelte/kit's own, which loads Prismic's v5 toolbar. That one ends a preview at
	// once when the link that opened it carried no session, and ours are not known to carry one.
	import PrismicPreview from '$lib/components/PrismicPreview.svelte';
	import { page } from '$app/state';
	import { siteOrigin } from '$lib/seo';
	import { repositoryName } from '$lib/prismicio';
	import '../app.css';

	import { afterNavigate, goto, beforeNavigate, type NavigationTarget } from '$app/navigation';
	import { fade } from '$lib/transitions';
	import { onMount, type Snippet } from 'svelte';
	import LandscapeModal from '$lib/components/LandscapeModal.svelte';

	let { children, data }: { children?: Snippet; data: { isPreviewSession: boolean } } = $props();

	// The fleet form-e2e probe waits for this before it fills the contact form, so
	// its input is not wiped by hydration.
	onMount(() => document.documentElement.setAttribute('data-hydrated', ''));

	// Last-resort <meta name="description"> so every page ships a non-empty description even
	// when its Prismic doc leaves meta_description empty (or the route has no Prismic doc, e.g.
	// /contact). Copy is derived from the site's own homepage/about wording —
	// no invented facts or claims. A doc's real meta_description always wins over this.
	const DEFAULT_DESCRIPTION =
		'ERP Industrials is a commercial real estate investment firm in the Permian Basin, with office and industrial assets across Midland and Odessa, Texas.';
	let metaDescription = $derived(page.data.meta_description || DEFAULT_DESCRIPTION);

	let main: HTMLElement;
	let isSnappy = $state(true);
	let isTransitioning = $state(false);

	// Custom fade-to-black route transition: cancel the nav, show the overlay, then re-issue the
	// real navigation after the fade. navTimer/pendingUrl keep it robust to interruption.
	let navTimer: ReturnType<typeof setTimeout> | undefined;
	let pendingUrl: string | undefined;

	// An editor closing the Prismic toolbar: PrismicPreview goes from /preview/about to /about. It
	// lets only its own first navigation out of the preview, so that one must not be cancelled and
	// re-issued: the second is taken for a stray link and sent back to /preview/about.
	let endingPreview = false;
	const endsPreview = (from: NavigationTarget | null, to: NavigationTarget | null) =>
		data.isPreviewSession &&
		!!from?.params?.preview &&
		(from.url.pathname.replace(/^\/preview(?=\/|$)/, '') || '/') === to?.url.pathname;

	beforeNavigate(({ cancel, to, from, type }) => {
		endingPreview = endsPreview(from, to);
		if (type === 'popstate' || endingPreview) {
			// Browser Back/Forward: let it proceed. Re-issuing it via goto() would
			// push a NEW history entry instead of going back, trapping the user. Also
			// cancel any in-flight deferred goto so a mid-fade Back isn't overridden by
			// the pending forward navigation.
			clearTimeout(navTimer);
			isTransitioning = false;
			pendingUrl = undefined;
			return;
		}
		if (!to?.route.id) return; // external / unmatched route — navigate normally, no overlay
		if (from && to.url.pathname === from.url.pathname) return; // same page (hash/query) — no fade

		// Our own deferred goto reaching its target: let it proceed (don't re-defer → no loop).
		if (isTransitioning && pendingUrl === to.url.href) return;

		// First navigation, or a new click mid-transition: (re-)defer to the newest destination so
		// rapid clicks land on the last one clicked instead of double-navigating.
		cancel();
		isTransitioning = true;
		pendingUrl = to.url.href;
		clearTimeout(navTimer);
		navTimer = setTimeout(() => {
			// If the navigation errors/redirects (no afterNavigate fires), clear the overlay so it can't stick.
			goto(to.url).catch(() => {
				isTransitioning = false;
				pendingUrl = undefined;
			});
		}, 400);
	});

	afterNavigate(() => {
		// The page an editor ends a preview on is the one they were reading: keep their place.
		if (!endingPreview) {
			setTimeout(() => {
				main?.scrollTo({ top: 0, behavior: 'instant' });
			}, 400);
		}

		setTimeout(() => {
			isTransitioning = false;
			pendingUrl = undefined;
		}, 800);
	});
</script>

<svelte:head>
	<title
		>{page.error
			? `${page.status === 404 ? 'Page not found' : 'Something went wrong'} | ERP Industrials`
			: page.data.title || 'ERP Industrials'}</title
	>
	<meta name="description" content={metaDescription} />
	<meta property="og:description" content={metaDescription} />
	{#if page.data.meta_title}
		<meta property="og:title" content={page.data.meta_title} />
	{/if}
	{#if page.data.meta_image}
		<meta property="og:image" content={page.data.meta_image} />
		<meta name="twitter:card" content="summary_large_image" />
	{/if}
	<!-- An error page (+error.svelte, noindex) names no canonical: it is not a page of the site. -->
	{#if !page.error}
		<link rel="canonical" href={siteOrigin(page.url) + page.url.pathname} />
	{/if}
</svelte:head>

<!-- Mandatory snapping, so a scroll always comes to rest on a whole slide. e53777a (2026-06-03)
     moved to proximity because mandatory fought the old JS that toggled slides between sticky and
     relative; with that gone, mandatory puts every snap point on a slide boundary in Chromium and
     WebKit, while proximity let a scroll stop anywhere, half on one slide and half on the next. -->
<main
	bind:this={main}
	tabindex="-1"
	class="outline-none {isSnappy
		? 'snap-y snap-mandatory'
		: ''} h-dvh overflow-x-hidden overflow-y-auto m-0 scroll-smooth overscroll-none"
>
	{@render children?.()}
</main>
{#if isTransitioning}
	<div class="w-screen h-dvh bg-black fixed top-0 left-0 z-40" transition:fade></div>
{/if}

<LandscapeModal />
{#if data.isPreviewSession}
	<PrismicPreview {repositoryName} />
{/if}
