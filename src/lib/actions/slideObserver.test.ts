import { describe, expect, it } from 'vitest';

import { slideObserver } from './slideObserver';

// Stubs nothing itself: jsdom has neither API, so this is what shows that vitest still runs
// vitest-setup.ts (`setupFiles` in vite.config.js).
describe('the browser APIs vitest-setup.ts provides', () => {
	it('lets an action that builds an IntersectionObserver mount and unmount', () => {
		const action = slideObserver(document.createElement('section'), { navLight: true });
		expect(() => action.destroy()).not.toThrow();
	});

	it('answers matchMedia, which svelte/motion reads as it loads', () => {
		expect(window.matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(false);
	});
});
