import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import type { Connect, Plugin } from 'vite'

// Two pages: index.html is the static landing page at "/" (built on the design kit in public/assets), and
// app.html is the React app for every other route. Dev and preview send any other page request to app.html,
// the way the production host must too (see API_INTEGRATION_MAP.md, Hosting).
const appFallback: Connect.NextHandleFunction = (req, _res, next) => {
  const path = (req.url ?? '/').split('?')[0]
  const isPage = req.method === 'GET' && (req.headers.accept ?? '').includes('text/html')
  // /api is never a page: sign-in opens /api/v1/auth/... as a page load, and it must reach the backend proxy.
  const isApi = path === '/api' || path.startsWith('/api/')
  if (isPage && !isApi && path !== '/' && path !== '/index.html' && !path.includes('.')) req.url = '/app.html'
  next()
}
const twoPages: Plugin = {
  name: 'two-pages',
  configureServer: (server) => { server.middlewares.use(appFallback) },
  configurePreviewServer: (server) => { server.middlewares.use(appFallback) },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
    twoPages,
  ],
  build: {
    rollupOptions: {
      input: { landing: 'index.html', app: 'app.html' },
    },
  },
  // The browser only ever talks to this origin, so the backend's session cookie is stored for it and sent
  // on every call without CORS. 127.0.0.1 rather than localhost: Node may resolve localhost to IPv6 first.
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:8000',
    },
  },
})
