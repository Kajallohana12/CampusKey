import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Read VITE_* values from the repository-root .env so the API and the web app
// share one gitignored secrets file instead of one per folder.
const repoRoot = fileURLToPath(new URL('..', import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  envDir: repoRoot,
  plugins: [react()],
  server: {
    // Listen on all interfaces so both http://localhost:5173 and
    // http://127.0.0.1:5173 work with a plain `npm run dev`.
    host: true,
    port: 5173,
    strictPort: true,
  },
})
