<script lang="ts">
	import { enhance } from '$app/forms';
	import * as env from '$app/env/public';
	import { loadTurnstile } from '$lib/turnstile';
	import type { ActionData, PageData } from './$types';
	let { data, form }: { data: PageData; form: ActionData } = $props();
	import Nav from '$lib/components/Nav.svelte';
	import { isFilled } from '@prismicio/client';
	import ContentWidth from '$lib/components/ContentWidth.svelte';
	import DefaultButton from '$lib/components/Buttons/DefaultButton.svelte';
	import { LoaderCircle } from '@lucide/svelte';
	import { fade } from '$lib/transitions';

	import type { NavDocumentDataLinksItem } from '../../../prismicio-types';
	const navLinks = $derived(
		data.nav.data.links.map((link: NavDocumentDataLinksItem) => ({
			href: isFilled.link(link.href) ? link.href.url || '#' : '#',
			text: link.text || ''
		}))
	);

	let submitting = $state(false);
	let thankYouHeading = $state<HTMLElement>();

	// Move focus to the confirmation when the form succeeds, so keyboard/SR users are told.
	$effect(() => {
		if (form?.success) thankYouHeading?.focus();
	});

	// Optional Cloudflare Turnstile — dark until PUBLIC_TURNSTILE_SITE_KEY is set;
	// rendered explicitly (works on full load + SPA nav). createIngestAction reads
	// the injected cf-turnstile-response input and forwards it for central verify.
	const turnstileSiteKey = env.PUBLIC_TURNSTILE_SITE_KEY?.trim();
	let turnstileEl = $state<HTMLDivElement>();

	$effect(() => {
		const el = turnstileEl;
		if (!turnstileSiteKey || !el) return;
		let widgetId: string | undefined;
		let cancelled = false;
		loadTurnstile()
			.then((turnstile) => {
				if (cancelled || !el.isConnected) return;
				widgetId = turnstile.render(el, { sitekey: turnstileSiteKey });
			})
			.catch((err) => {
				console.warn('[turnstile] widget did not render:', err);
			});
		return () => {
			cancelled = true;
			if (widgetId !== undefined) {
				try {
					window.turnstile?.remove(widgetId);
				} catch {
					// already torn down (e.g. by navigation)
				}
			}
		};
	});

	import { afterNavigate, disableScrollHandling } from '$app/navigation';
	import { isNavLight } from '$lib/stores/isNavLight';
	import ContactFooter from '$lib/components/ContactFooter.svelte';
	import { onMount } from 'svelte';

	afterNavigate(() => {
		disableScrollHandling();
		isNavLight.set(true);
		// No scroll reset here: <main> is the scroll container, and the layout's afterNavigate
		// returns it to the top (a window.scrollTo here never moved anything).
	});

	onMount(() => {
		isNavLight.set(true);
	});
</script>

<Nav {navLinks} isLogoLarge={false} />

<!-- The section and its own footer share one column at least a screen tall, so the footer sits at
     the bottom of the page and the whole page scrolls as one: a little at 1440×900 (103px), as the
     design's own 984px-tall page does. The section used to be a fixed full-screen layer that scrolled
     inside itself under the shared footer band, so the bottom of the form sat behind the footer. -->
<div class="min-h-dvh flex flex-col snap-start">
	<section class="flex-1 w-screen">
		<ContentWidth
			class="flex flex-col md:flex-row md:items-start justify-center pt-28 md:pt-48 md:pb-12"
		>
			<div class="w-full md:w-1/3 flex flex-col gap-4">
				<h2 class="text-white mb-4">We'd Love to Hear from You</h2>
				<p class="text-white mb-12">
					Please send us a message so that we can know how to best serve you and your industrial
					real estate needs.
				</p>
				<div class="button-text text-white">VISIT</div>
				<p class="text-white mb-4 whitespace-pre-line">
					400 W. Illinois Avenue, Suite 1630 <br /> Midland, TX 79701
				</p>
				<div class="button-text text-white">CALL</div>
				<a
					href="tel:+14322428850"
					class="text-white mb-4 inline-block hover:opacity-80 transition-opacity"
				>
					432.242.8850
				</a>
				<div class="button-text text-white">MESSAGE</div>
				<a
					href="mailto:info@erpfunds.com"
					class="text-white inline-block hover:opacity-80 transition-opacity"
				>
					info@erpfunds.com
				</a>
			</div>
			<div class="w-full md:w-2/3 mt-10 mb-16 md:my-0 md:pl-16 relative">
				{#if !form?.success}
					{#if form?.error}
						<div
							class="absolute flex flex-col items-center justify-center -top-24 right-0 border-[#b21c0e] border-2 bg-black"
							transition:fade
							role="alert"
						>
							<h5 class="text-subtle-blue p-8">
								Something went wrong sending your message. Please check your details and try again.
							</h5>
						</div>
					{/if}
					<form
						class="w-full flex flex-col gap-8"
						name="contact"
						id="contact"
						method="POST"
						use:enhance={() => {
							submitting = true;
							return async ({ update }) => {
								await update();
								submitting = false;
							};
						}}
					>
						<h5 class="text-white">SEND US A MESSAGE</h5>

						<!-- Anti-bot: per-request timing token + a hidden honeypot. Naive bots
					     fill the honeypot; a too-fast fill is caught by the timing screen. -->
						<input type="hidden" name="ts" value={data.formTs} />
						<input
							type="text"
							name="bot-field"
							tabindex="-1"
							autocomplete="off"
							aria-hidden="true"
							class="hidden"
						/>

						<div class="w-full flex flex-col gap-8 md:gap-0 md:flex-row justify-between">
							<input
								type="email"
								name="email"
								placeholder="Your Email"
								aria-label="Your email"
								required
								class="md:w-[45%]"
							/>
							<select
								name="interest"
								class="md:w-[45%] cursor-pointer"
								aria-label="Area of interest"
								required
							>
								<option value="" disabled selected>Select Interest</option>
								<option value="Leasing">Leasing</option>
								<option value="Investor Relations">Investor Relations</option>
								<option value="Property Sales and Acquistions">
									Property Sales and Acquisitions
								</option>
							</select>
						</div>
						<div class="w-full">
							<textarea
								name="message"
								class="w-full h-48"
								placeholder="Your Message"
								aria-label="Your message"
								required></textarea>
						</div>
						{#if turnstileSiteKey}
							<!-- Cloudflare Turnstile mount point; the effect renders it explicitly and
						     injects a hidden cf-turnstile-response input that createIngestAction forwards. -->
							<div class="cf-turnstile" bind:this={turnstileEl}></div>
						{/if}
						<button
							type="submit"
							disabled={submitting}
							class="hover:bg-erp-blue border-white border-2 text-white active:bg-black w-full md:w-fit text-center mb-5 sm:mb-0 uppercase cursor-pointer text-nowrap transition-all duration-300 active:-translate-y-2 disabled:cursor-not-allowed disabled:opacity-70"
						>
							{#if !submitting}
								Submit
							{:else}
								<div>
									<LoaderCircle class="leading-4 w-4 size-[2em] animate-spin" strokeWidth={2} />
								</div>
							{/if}
						</button>
					</form>
				{/if}
				<!-- An always-present live region, empty (and zero-size) until the thank-you
			     renders inside it, so a screen reader announces it. It is also the success
			     signal the fleet's form-e2e probe waits for. -->
				<div role="status">
					{#if form?.success}
						<div class="w-full h-72 flex flex-col items-center justify-center gap-16">
							<h5 class="text-white" bind:this={thankYouHeading} tabindex="-1">THANK YOU!</h5>
							<p class="text-white">
								We'll get back to you as soon as possible. In the meantime, explore our available
								properties.
							</p>
							<DefaultButton text="AVAILABILITIES" href="/portfolio" filled={false} />
						</div>
					{/if}
				</div>
			</div>
		</ContentWidth>
	</section>

	<ContactFooter />
</div>

<style>
	input,
	select,
	textarea {
		border-radius: 4px;
		background: #1d1c1c;
		padding: 12px;
	}
	input,
	select,
	textarea {
		color: white;
		resize: none;
	}
	input::placeholder,
	textarea::placeholder,
	select:invalid {
		color: #ffffff99;
	}
	/* WebKit draws its own light box over the background unless the native look is off, so the arrow
	   is drawn here. `:invalid` is the required select still on its empty "Select Interest". */
	select {
		appearance: none;
		padding-right: 40px;
		background: #1d1c1c
			url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-opacity='.6' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")
			no-repeat right 12px center / 16px;
	}
	/* Forced colours replace the dark fill but keep the pale arrow, so give the native look back. */
	@media (forced-colors: active) {
		select {
			appearance: auto;
			background-image: none;
		}
	}

	button {
		font-weight: 500;
		line-height: 24px;
		text-align: center;
		border-radius: 3px;
		display: flex;
		padding: 10px;
		justify-content: center;
		align-items: center;
		min-width: 160px;
	}

	@media only screen and (max-width: 768px) {
		button {
			font-style: normal;
			font-weight: 500;
			text-align: center;
			border-radius: 3px;
			padding: 10px;
		}
	}
</style>
