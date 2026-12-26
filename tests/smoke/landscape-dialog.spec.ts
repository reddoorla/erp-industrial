import { test, expect, type Page } from '@playwright/test';

// A phone held sideways gets a full-screen "Please Switch to Portrait Mode". Until 2026-12-24 it had
// no way past (F04-20; WCAG 2.1 SC 1.3.4). The operator kept it and asked for it to be dismissible:
// a close control for a thumb and a keyboard, Escape, and no second showing in the same visit.
// /contact, because the dialog covers every route and that page holds the form.

const LANDSCAPE = { width: 844, height: 390 };
const PORTRAIT = { width: 390, height: 844 };

// isMobile + hasTouch is what makes Chromium answer `(pointer: coarse)`.
test.use({ viewport: LANDSCAPE, isMobile: true, hasTouch: true });

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Please Switch to Portrait Mode' });
const close = (page: Page) => dialog(page).getByRole('button', { name: 'Close', exact: true });

async function open(page: Page) {
	await page.goto('/contact');
	await page.locator('html[data-hydrated]').waitFor({ state: 'attached' });
}

// The dialog follows a media query, so "still closed" needs a wait before it means anything.
async function expectStaysClosed(page: Page) {
	await page.waitForTimeout(1000);
	await expect(dialog(page)).toHaveCount(0);
}

test('a sideways phone gets the dialog, with a close control a thumb can hit', async ({ page }) => {
	await open(page);
	await expect(dialog(page)).toBeVisible();
	const box = (await close(page).boundingBox())!;
	expect(box.width).toBeGreaterThanOrEqual(44);
	expect(box.height).toBeGreaterThanOrEqual(44);

	await close(page).tap();
	await expect(dialog(page)).toHaveCount(0);
	await expect(page.locator('main')).toBeFocused();
	await page.locator('form#contact input:visible').first().tap();
});

test('a double tap on the close control does not open the menu', async ({ page }) => {
	await open(page);
	const box = (await close(page).boundingBox())!;
	const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
	await page.touchscreen.tap(x, y);
	await expect(dialog(page)).toHaveCount(0);
	await page.touchscreen.tap(x, y);
	await expectStaysClosed(page);
	await expect(page.getByRole('button', { name: 'Close menu' })).toHaveCount(0);
});

// The second tap of a double tap lands while the dialog is closing, and must not reach the page:
// scrolled, the form's message field is under the button. With reduced motion there is no fade.
for (const reducedMotion of ['reduce', 'no-preference'] as const) {
	test(`a double tap on the close control does not reach the page (motion: ${reducedMotion})`, async ({
		page
	}) => {
		await page.emulateMedia({ reducedMotion });
		await open(page);
		await page.evaluate(() => {
			document.querySelector('main')!.addEventListener('click', () => {
				document.documentElement.dataset.tapFellThrough = '';
			});
		});
		const box = (await close(page).boundingBox())!;
		const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
		await page.touchscreen.tap(x, y);
		await page.waitForTimeout(200);
		// "Open menu" is just above; a second tap a little high must not find it either.
		expect(
			await page.evaluate(
				([x, y]) => !!document.elementFromPoint(x, y)?.closest('button'),
				[x, box.y - 24]
			)
		).toBe(false);
		await page.touchscreen.tap(x, y);
		await expect(dialog(page)).toHaveCount(0);
		await expect(page.locator('html')).not.toHaveAttribute('data-tap-fell-through');

		// The page takes taps again once the dialog is gone; also proves the listener works.
		await page.waitForTimeout(600);
		await page.touchscreen.tap(x, y);
		await expect(page.locator('html')).toHaveAttribute('data-tap-fell-through');
	});

	test(`the field being filled still takes typing after a double tap (motion: ${reducedMotion})`, async ({
		page
	}) => {
		await page.emulateMedia({ reducedMotion });
		await page.setViewportSize(PORTRAIT);
		await open(page);
		const field = page.locator('form#contact input:visible').first();
		await field.fill('ab');
		await page.setViewportSize(LANDSCAPE);
		await expect(close(page)).toBeFocused();
		const box = (await close(page).boundingBox())!;
		const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
		await page.touchscreen.tap(x, y);
		await page.waitForTimeout(200);
		await page.touchscreen.tap(x, y);
		await expect(dialog(page)).toHaveCount(0);
		await page.keyboard.type('cd');
		await expect(field).toHaveValue('abcd');
	});
}

test('closing gives the focus back without scrolling the page', async ({ page }) => {
	await page.setViewportSize(PORTRAIT);
	await open(page);
	// +layout.svelte scrolls <main> to the top 400ms after a load.
	await page.waitForTimeout(600);
	const field = page.locator('form#contact input:visible').first();
	await field.focus();
	await page.setViewportSize(LANDSCAPE);
	await expect(close(page)).toBeFocused();
	const scrolledTo = await page.locator('main').evaluate((main) => {
		main.scrollTo({ top: main.scrollHeight, behavior: 'instant' });
		return main.scrollTop;
	});
	expect(scrolledTo).toBeGreaterThan(300);
	await close(page).tap();
	await expect(dialog(page)).toHaveCount(0);
	await expect(field).toBeFocused();
	// A scroll set off by the focus would be smooth, so give it time to show.
	await page.waitForTimeout(500);
	expect(await page.locator('main').evaluate((main) => main.scrollTop)).toBe(scrolledTo);
});

// As the footer's phone links are, from 768px up.
test('focus goes to the page when what had it is hidden sideways', async ({ page }) => {
	await page.setViewportSize(PORTRAIT);
	await open(page);
	const field = page.locator('form#contact input:visible').first();
	await field.focus();
	await page.setViewportSize(LANDSCAPE);
	await expect(close(page)).toBeFocused();
	await field.evaluate((el) => (el.style.display = 'none'));
	await close(page).tap();
	await expect(dialog(page)).toHaveCount(0);
	await expect(page.locator('main')).toBeFocused();
});

test('focus goes to the page when what had it is gone', async ({ page }) => {
	await page.setViewportSize(PORTRAIT);
	await open(page);
	const field = page.locator('form#contact input:visible').first();
	await field.focus();
	await page.setViewportSize(LANDSCAPE);
	await expect(close(page)).toBeFocused();
	await field.evaluate((el) => el.remove());
	await close(page).tap();
	await expect(page.locator('main')).toBeFocused();
});

test('once dismissed it stays dismissed, through a rotation and a reload', async ({ page }) => {
	await open(page);
	await close(page).tap();
	await expect(dialog(page)).toHaveCount(0);

	await page.setViewportSize(PORTRAIT);
	await page.waitForTimeout(500);
	await page.setViewportSize(LANDSCAPE);
	await expectStaysClosed(page);

	await page.reload();
	await page.locator('html[data-hydrated]').waitFor({ state: 'attached' });
	await expectStaysClosed(page);
});

test('the keyboard reaches the close control, and Enter closes the dialog', async ({ page }) => {
	await open(page);
	await expect(close(page)).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(dialog(page)).toHaveCount(0);
});

// Both motion settings: before the tap layer, a dialog with no fade left the page before its teardown
// ran, which lost the focus once.
for (const reducedMotion of ['reduce', 'no-preference'] as const) {
	test(`Escape closes it for the visit, and focus goes back to the field being filled (motion: ${reducedMotion})`, async ({
		page
	}) => {
		await page.emulateMedia({ reducedMotion });
		await page.setViewportSize(PORTRAIT);
		await open(page);
		await expectStaysClosed(page);
		const field = page.locator('form#contact input:visible').first();
		await field.focus();

		await page.setViewportSize(LANDSCAPE);
		await expect(close(page)).toBeFocused();
		await page.keyboard.press('Escape');
		await expect(dialog(page)).toHaveCount(0);
		await expect(field).toBeFocused();

		await page.setViewportSize(PORTRAIT);
		await page.waitForTimeout(500);
		await page.setViewportSize(LANDSCAPE);
		await expectStaysClosed(page);
	});
}

test('turning the phone upright closes it without counting as a dismissal', async ({ page }) => {
	await open(page);
	await expect(dialog(page)).toBeVisible();
	await page.setViewportSize(PORTRAIT);
	await expect(dialog(page)).toHaveCount(0);
	await page.setViewportSize(LANDSCAPE);
	await expect(dialog(page)).toBeVisible();
});

// SvelteKit puts the focus on <body> once a navigation lands.
test('a navigation that lands while the dialog is open leaves the focus on Close', async ({
	page
}) => {
	await page.setViewportSize(PORTRAIT);
	await open(page);
	await page.locator('a[href="/"]').first().dispatchEvent('click');
	await page.setViewportSize(LANDSCAPE);
	await expect(close(page)).toBeFocused();
	await expect.poll(() => new URL(page.url()).pathname).toBe('/');
	await expect(page.locator('section[data-slice-type]').first()).toBeAttached();
	await expect(close(page)).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(dialog(page)).toHaveCount(0);
});

test('Escape closes only the dialog when the mobile menu is open behind it', async ({ page }) => {
	await page.setViewportSize(PORTRAIT);
	await open(page);
	await page.getByRole('button', { name: 'Open menu' }).tap();
	const menuClose = page.getByRole('button', { name: 'Close menu' });
	await expect(menuClose).toBeFocused();

	await page.setViewportSize(LANDSCAPE);
	await expect(close(page)).toBeFocused();
	// A Tab from the only control takes focus out of the dialog.
	await page.keyboard.press('Tab');
	await page.keyboard.press('Escape');
	await expect(dialog(page)).toHaveCount(0);
	await expect(menuClose).toBeVisible();
	await expect(menuClose).toBeFocused();
});
