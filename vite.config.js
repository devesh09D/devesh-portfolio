import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Fills the live address (VITE_SITE_URL in .env) into the share and search tags.
// Until it's set, tags that need a full address are left out instead of shipping broken links.
const siteUrl = (mode) => ({
  name: 'site-url',
  transformIndexHtml: {
    order: 'pre',
    handler(html) {
      const url = (loadEnv(mode, process.cwd()).VITE_SITE_URL || '').replace(/\/$/, '')
      if (url) return html.replaceAll('__SITE_URL__', url)
      return html
        .replace(/\s*<link rel="canonical"[^>]*>/, '')
        .replace(/\s*<meta property="og:url"[^>]*>/, '')
        .replaceAll('__SITE_URL__', '')
    },
  },
})

export default defineConfig(({ mode }) => ({
  plugins: [react(), siteUrl(mode)],
}))
