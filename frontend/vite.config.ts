import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
  ],
  // The browser only ever talks to this origin, so the backend's session cookie is stored for it and sent
  // on every call without CORS. 127.0.0.1 rather than localhost: Node may resolve localhost to IPv6 first.
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:8000',
    },
  },
})
