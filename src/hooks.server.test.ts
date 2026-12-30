import { beforeEach, describe, expect, it, vi } from 'vitest';

const app = vi.hoisted(() => ({ building: false }));
vi.mock('$app/env', () => ({
	get building() {
		return app.building;
	}
}));

import { handle } from './hooks.server';

const page = new Response('the page');
const resolve = vi.fn(async () => page);
const request = (path: string) => {
	const url = new URL(path, 'https://www.erpfunds.com');
	// As kit does while prerendering.
	if (app.building) {
		Object.defineProperty(url, 'search', {
			get() {
				throw new Error('url_search_unavailable_prerender');
			}
		});
	}
	return handle({ event: { url, route: { id: null } }, resolve } as unknown as Parameters<
		typeof handle
	>[0]);
};

beforeEach(() => {
	app.building = false;
	resolve.mockClear();
});

describe('the server hook', () => {
	it('answers an old URL itself with a 301 that keeps the query', async () => {
		const response = await request('/industrial-properties.html?utm_source=midlandpolo');
		expect(response.status).toBe(301);
		expect(response.headers.get('location')).toBe('/?utm_source=midlandpolo');
		expect(resolve).not.toHaveBeenCalled();
		expect(response.headers.has('x-sveltekit-normalize')).toBe(false);
	});

	it('leaves every other URL to the site', async () => {
		expect(await request('/about?utm_source=x')).toBe(page);
	});

	it("redirects kit's prerender crawler without the query, marked so it writes no static page", async () => {
		app.building = true;
		const response = await request('/buildout-map');
		expect(response.status).toBe(301);
		expect(response.headers.get('location')).toBe('https://properties.erpfunds.com/');
		expect(response.headers.get('x-sveltekit-normalize')).toBe('1');
		expect(await request('/about')).toBe(page);
	});
});
