import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => {
	const regras = ['User-agent: *', 'Allow: /'];
	if (site) {
		const base = new URL(import.meta.env.BASE_URL.replace(/\/?$/, '/'), site);
		regras.push(`Sitemap: ${new URL('sitemap-index.xml', base)}`);
	}
	return new Response(regras.join('\n') + '\n', {
		headers: { 'Content-Type': 'text/plain; charset=utf-8' },
	});
};
