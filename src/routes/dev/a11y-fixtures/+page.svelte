<svelte:head>
	<title>a11y fixtures — Reddoor</title>
	<meta
		name="description"
		content="Reddoor accessibility fixtures — semantic landmarks, heading hierarchy, and a stable target for @lhci/cli and Playwright + axe-core coverage. Not linked from the public site."
	/>
	<!-- Internal CI audit target: lighthouse/playwright-a11y configs hardcode this URL, so do not
	     move it. The /dev layout guard 404s it on a deployed site; noindex stays as a second
	     line. robots.txt also disallows /dev/. -->
	<meta name="robots" content="noindex" />
</svelte:head>

<!-- The body is black (app.html) and the page text inherits black, so the fixtures
     set their own light text: before this, every line here was black on black. -->
<main class="text-white">
	<header>
		<h1>Accessibility fixtures</h1>
		<p>
			This page exists so <code>@lhci/cli</code> and Playwright + axe-core have a stable target with predictable
			a11y characteristics. It is not linked from the public site.
		</p>
	</header>

	<section aria-labelledby="landmarks-heading">
		<h2 id="landmarks-heading">Landmarks</h2>
		<p>
			A single <code>main</code> wraps the page; sections each declare
			<code>aria-labelledby</code> matched to their heading id so screen readers and axe both see a clean
			outline.
		</p>
	</section>

	<section aria-labelledby="links-heading">
		<h2 id="links-heading">Links</h2>
		<p>
			<a href="/" class="underline">Back to home</a> — relative link with descriptive visible text,
			so no
			<code>aria-label</code> override is needed.
		</p>
	</section>
</main>
