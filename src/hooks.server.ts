import { building } from '$app/env';
import type { Handle } from '@sveltejs/kit/hooks';

import { setSecurityHeaders } from '$lib/security/headers';
import { legacyLocation, legacyRedirect } from '$lib/legacy-redirects';

export const handle: Handle = async ({ event, resolve }) => {
	// Old URLs that 404ed go to their successors, query string kept ($lib/legacy-redirects says
	// which and why). For a client-side data request kit itself turns this 301 into its JSON
	// redirect (kit's respond.js, "If user does `return Response(30x)` in handle hook").
	//
	// While building, the request is kit's prerender crawler following a link to an old URL. Kit
	// throws on a read of the query there, which would fail the build.
	const location = building ? legacyRedirect(event.url.pathname) : legacyLocation(event.url);
	if (location) {
		const headers = new Headers({ location });
		// Without this, which kit's own trailing-slash redirects also carry, kit writes a static
		// meta-refresh page that Netlify serves with a 200 ahead of this 301.
		if (building) headers.set('x-sveltekit-normalize', '1');
		return new Response(null, { status: 301, headers });
	}
	const response = await resolve(event);
	setSecurityHeaders(response.headers, event.route.id);
	return response;
};
