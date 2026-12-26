// @ts-check
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

if (existsSync('.env')) loadEnvFile('.env');

const site = process.env.SITE_URL ? new URL(process.env.SITE_URL) : undefined;

export default defineConfig({
	site: site?.origin,
	base: site?.pathname,
	i18n: { defaultLocale: 'pt', locales: ['pt', 'en'] },
	integrations: site ? [sitemap({
		i18n: { defaultLocale: 'pt', locales: { pt: 'pt-BR', en: 'en' } },
	})] : [],
});
