import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
 const env = loadEnv(mode, process.cwd(), '');
 const upstream = env.BRIO_DEV_MW_ORIGIN || 'http://127.0.0.1:8080';
 const proxy = {
  '^/(api|index|load|rest|opensearch_desc)\\.php(?:/|\\?|$)': { target: upstream, changeOrigin: true, cookieDomainRewrite: '' },
  '^/(images|resources|extensions|skins)/': { target: upstream, changeOrigin: true, cookieDomainRewrite: '' }
 };
 return {
  plugins: [sveltekit(), tailwindcss()],
  server: { proxy },
  preview: { proxy },
  test: { include: ['src/**/*.test.ts'] }
 };
});
