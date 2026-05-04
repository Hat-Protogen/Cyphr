import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		// adapter-auto only supports some environments, see https://svelte.dev/docs/kit/adapter-auto for a list.
		// If your environment is not supported, or you settled on a specific environment, switch out the adapter.
		// See https://svelte.dev/docs/kit/adapters for more information about adapters.
		adapter: adapter(),
		// Prevents other pages from embedding this one for clickjacking attacks
		csp: {
			directives: {
				'script-src': ['self',
					'https://apis.google.com',
					'https://apis.google.com/js/api.js?onload=__iframefcb53093',
					'https://lh3.googleusercontent.com',
					'https://localhost',
					'https://cyphr-b53ab.web.app/'
				]

			},
			// must be specified with either the `report-uri` or `report-to` directives, or both
			reportOnly: {
				'script-src': ['self'],
				'report-uri': ['/']
			}
		}
	}
};

export default config;
