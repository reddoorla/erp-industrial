import { test, expect, type Page } from '@playwright/test';

// Chromium only (the shared config runs chromium): whether window has a listener
// for this event, read through the DevTools protocol.
async function windowListens(page: Page, type: string) {
	const cdp = await page.context().newCDPSession(page);
	try {
		const { result } = await cdp.send('Runtime.evaluate', { expression: 'window' });
		const { listeners } = await cdp.send('DOMDebugger.getEventListeners', {
			objectId: result.objectId!
		});
		return listeners.some((l) => l.type === type);
	} finally {
		await cdp.detach();
	}
}

function watchToolbar(page: Page) {
	const requests: string[] = [];
	page.on('request', (r) => {
		if (/static\.cdn\.prismic\.io\/prismic\.js|prismic-toolbar/.test(r.url()))
			requests.push(r.url());
	});
	return requests;
}

test('a normal visit loads no Prismic toolbar', async ({ page, context }) => {
	const requests = watchToolbar(page);
	await page.goto('/', { waitUntil: 'load' });
	await page.waitForTimeout(3000);
	expect(requests).toEqual([]);
	expect((await context.cookies()).filter((c) => c.name.startsWith('io.prismic'))).toEqual([]);
});

test('a preview session still loads the Prismic toolbar', async ({ page, context, baseURL }) => {
	await context.addCookies([{ name: 'io.prismic.preview', value: '{}', url: baseURL! }]);
	const requests = watchToolbar(page);
	await page.goto('/preview', { waitUntil: 'domcontentloaded' });
	await expect.poll(() => requests.length, { timeout: 15_000 }).toBeGreaterThan(0);
});

// The layout's fade cancels a navigation and re-issues it. It must not do that to the one
// PrismicPreview starts here, or the editor is sent back to /preview/about (#87).
test('ending a preview reaches the published page, where the editor was reading', async ({
	page,
	context,
	baseURL
}) => {
	// Room for a cold dev server's first compile of /preview/about.
	test.setTimeout(60_000);
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await context.addCookies([{ name: 'io.prismic.preview', value: '{}', url: baseURL! }]);
	await page.goto('/preview/about', { waitUntil: 'domcontentloaded' });
	await page.locator('html[data-hydrated]').waitFor({ state: 'attached' });
	expect(await windowListens(page, 'prismicPreviewEnd'), 'PrismicPreview listens').toBe(true);
	// <main> is what scrolls, and the layout returns it to the top 400ms after a load.
	await page.waitForTimeout(1000);
	const scrollTop = () => page.locator('main').evaluate((main) => main.scrollTop);
	await page.locator('main').evaluate((main) => main.scrollTo({ top: 900, behavior: 'instant' }));
	await expect.poll(scrollTop).toBeGreaterThan(300);
	const readingAt = await scrollTop();

	const next = page.waitForEvent('framenavigated', {
		predicate: (f) => f === page.mainFrame(),
		timeout: 0
	});
	await page.evaluate(() =>
		window.dispatchEvent(new Event('prismicPreviewEnd', { cancelable: true }))
	);
	expect(new URL((await next).url()).pathname).toBe('/about');
	await page.waitForTimeout(1000);
	expect(new URL(page.url()).pathname).toBe('/about');
	expect(await scrollTop()).toBe(readingAt);
	expect(errors).toEqual([]);
});

// Without the cookie nothing keeps the visitor under /preview: a bookmarked preview address is then
// an ordinary page, and a link from it must still open at the top.
for (const [name, cookie, link, landsOn] of [
	['in a preview stays in the preview', true, '/office', '/preview/office'],
	['from a preview address with no preview session leaves it', false, '/office', '/office'],
	['from there to the same published page leaves it too', false, '/about', '/about']
] as const) {
	test(`a link followed ${name}, and opens at the top`, async ({ page, context, baseURL }) => {
		test.setTimeout(60_000);
		if (cookie)
			await context.addCookies([{ name: 'io.prismic.preview', value: '{}', url: baseURL! }]);
		await page.goto('/preview/about', { waitUntil: 'domcontentloaded' });
		await page.locator('html[data-hydrated]').waitFor({ state: 'attached' });
		await page.waitForTimeout(1000); // The layout returns <main> to the top 400ms after a load.
		const scrollTop = () => page.locator('main').evaluate((main) => main.scrollTop);
		await page.locator('main').evaluate((main) => main.scrollTo({ top: 900, behavior: 'instant' }));
		await expect.poll(scrollTop).toBeGreaterThan(300);
		await page.locator(`a[href="${link}"]`).first().dispatchEvent('click');
		await expect.poll(() => new URL(page.url()).pathname).toBe(landsOn);
		await expect.poll(scrollTop).toBe(0);
	});
}
