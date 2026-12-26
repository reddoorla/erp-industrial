<script lang="ts">
	import { onMount } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { X } from '@lucide/svelte';
	import { fade } from '$lib/transitions';

	// Per tab, so a reload does not bring the dialog back in the same visit.
	const DISMISSED_KEY = 'landscape-dialog-dismissed';

	let isSidewaysPhone = $state(false);
	let dismissed = $state(false);
	let dialog = $state<HTMLDialogElement>();
	const open = $derived(isSidewaysPhone && !dismissed);

	onMount(() => {
		try {
			dismissed = sessionStorage.getItem(DISMISSED_KEY) !== null;
		} catch {
			// Storage is blocked: the dismissal still holds until a reload.
		}
		// Only nudge phone-sized devices in landscape: very wide aspect ratio AND short AND touch.
		// Tablets in landscape have a taller, less extreme ratio (height ≥ ~700px), so they're left
		// alone and get the full layout.
		const mql = window.matchMedia(
			'(orientation: landscape) and (min-aspect-ratio: 3/2) and (max-height: 500px) and (pointer: coarse)'
		);
		const update = () => (isSidewaysPhone = mql.matches);
		update();
		mql.addEventListener('change', update);
		return () => mql.removeEventListener('change', update);
	});

	// A native modal: showModal() moves focus to the close button and makes the page behind it
	// inert. close() gives the focus back itself while the dialog is still in the page; it is given
	// back by hand too in case it does not, and because close() falls back to nothing.
	$effect(() => {
		const el = dialog;
		if (!open || !el) return;
		const active = document.activeElement as HTMLElement | null;
		// On a page that loaded sideways nothing had it, so it goes to <main>, which is what scrolls.
		const returnTo = active === document.body ? null : active;
		el.showModal();
		// showModal() focuses the button itself, except in WebKit when the phone is turned back while
		// the last one is still fading out.
		requestAnimationFrame(() => el.querySelector('button')?.focus());
		// Escape would also close an open mobile menu behind the dialog: Nav.svelte listens on the
		// document. Caught on the way down, because after a Tab the focus can be outside the dialog.
		const stop = (e: KeyboardEvent) => e.stopPropagation();
		document.addEventListener('keydown', stop, true);
		return () => {
			document.removeEventListener('keydown', stop, true);
			el.close();
			// What had focus may have left the page meanwhile (a navigation, a sent form), or be hidden
			// at this width (the footer's phone links); then it does not take the focus.
			returnTo?.focus({ preventScroll: true });
			if (document.activeElement !== returnTo) {
				document.querySelector('main')?.focus({ preventScroll: true });
			}
		};
	});

	// SvelteKit moves the focus to <body> after a navigation, and one can land while this is open.
	afterNavigate(() => {
		if (open) dialog?.querySelector('button')?.focus();
	});

	function dismiss() {
		dismissed = true;
		try {
			sessionStorage.setItem(DISMISSED_KEY, '1');
		} catch {
			// As above.
		}
	}

	const holdLayer = (_: Element) => ({ duration: 400 });
</script>

{#if open}
	<!-- The layer takes the second tap of a double tap, which would land on the page: Svelte makes the
	     dialog inert while it fades, and reduced motion has no fade. The empty span keeps it up for
	     400ms (on the layer itself, the transition would make that inert too). A tap here must not
	     move the focus or the caret, because the page gets both back as soon as the dialog closes. -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="fixed inset-0 z-50" onmousedown={(e) => e.preventDefault()}>
		<span out:holdLayer></span>
		<!-- `cancel` is Escape, and Android's back gesture. -->
		<dialog
			bind:this={dialog}
			oncancel={dismiss}
			aria-labelledby="landscape-dialog-title"
			transition:fade
			class="w-screen h-dvh max-w-none max-h-none fixed bg-black flex justify-center items-center top-0 left-0 z-50"
		>
			<h3 id="landscape-dialog-title" class="text-white">Please Switch to Portrait Mode</h3>
			<!-- The mobile menu's close button (Nav.svelte), icon at the same 24px. It sits below where the
			     "Open menu" button is, so a double tap does not close this and open the menu. -->
			<button
				class="absolute top-14 right-[4%] flex items-center justify-center min-h-11 min-w-11 opacity-60 hover:opacity-100 focus-visible:opacity-100 transition-all text-white"
				onclick={dismiss}
				aria-label="Close"
			>
				<X class="size-6" strokeWidth={1.75} />
			</button>
		</dialog>
	</div>
{/if}
