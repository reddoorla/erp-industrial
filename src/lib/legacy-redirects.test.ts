import { describe, expect, it } from 'vitest';

import { LEGACY_PATHS, legacyLocation, legacyRedirect } from './legacy-redirects';

describe('legacyRedirect', () => {
	it('sends each old URL that 404ed to its successor', () => {
		expect(legacyRedirect('/fasken-center.html')).toBe('/office');
		expect(legacyRedirect('/who-we-are.html')).toBe('/about');
		expect(legacyRedirect('/industrial-properties.html')).toBe('/');
		expect(legacyRedirect('/contact.html')).toBe('/contact');
		expect(legacyRedirect('/industrial-portfolio')).toBe('/portfolio');
	});

	it("sends Buildout's old listings page, and the spelling ERP's email used, to ERP's property site", () => {
		expect(legacyRedirect('/buildout-map')).toBe('https://properties.erpfunds.com/');
		expect(legacyRedirect('/buildoutmap')).toBe('https://properties.erpfunds.com/');
	});

	it('matches a path with or without one trailing slash', () => {
		expect(legacyRedirect('/buildout-map/')).toBe('https://properties.erpfunds.com/');
		expect(legacyRedirect('/industrial-portfolio/')).toBe('/portfolio');
	});

	it('matches whatever case the link was typed in', () => {
		expect(legacyRedirect('/Fasken-Center.html')).toBe('/office');
	});

	it('matches a percent-encoded path, and is null for one that does not decode', () => {
		expect(legacyRedirect('/industrial%2Dproperties.html')).toBe('/');
		expect(legacyRedirect('/contact%2ehtml/')).toBe('/contact');
		expect(legacyRedirect('/contact.html%')).toBeNull();
	});

	it("names no address of this site's own as an absolute URL, which could chain or loop", () => {
		const own = /^(?:.+\.)?(?:erpfunds\.com|netlify\.app)$/;
		const allowed = ['properties.erpfunds.com'];
		const hosts = Object.values(LEGACY_PATHS)
			.filter((target) => !target.startsWith('/'))
			.map((target) => new URL(target).hostname);
		expect(hosts).toContain('properties.erpfunds.com');
		expect(hosts.filter((host) => own.test(host) && !allowed.includes(host))).toEqual([]);
	});

	it('leaves every path of this site alone, its targets included, so nothing loops', () => {
		const own = [
			'/',
			'//',
			'/about',
			'/about/',
			'/office',
			'/portfolio',
			'/investors',
			'/contact',
			'/index.html'
		];
		// Only this site's own targets: an absolute URL to another host cannot loop back here.
		const targets = Object.values(LEGACY_PATHS).filter((target) => target.startsWith('/'));
		for (const path of [...own, ...targets]) expect(legacyRedirect(path), path).toBeNull();
	});
});

describe('legacyLocation', () => {
	it("keeps the visitor's query string, so a tagged sponsor link keeps its UTM tags", () => {
		const url = new URL(
			'https://www.erpfunds.com/industrial-properties.html?utm_source=midlandpolo&utm_medium=sponsor'
		);
		expect(legacyLocation(url)).toBe('/?utm_source=midlandpolo&utm_medium=sponsor');
	});

	it('keeps the query on a redirect to another site', () => {
		const url = new URL('https://www.erpfunds.com/buildout-map?utm_source=newsletter');
		expect(legacyLocation(url)).toBe('https://properties.erpfunds.com/?utm_source=newsletter');
	});

	it('adds no stray "?" when there is no query', () => {
		expect(legacyLocation(new URL('https://www.erpfunds.com/contact.html'))).toBe('/contact');
	});

	it('is null for a path that is not a legacy URL, query or not', () => {
		expect(legacyLocation(new URL('https://www.erpfunds.com/about?utm_source=x'))).toBeNull();
	});
});
