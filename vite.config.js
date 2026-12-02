import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { execSync } from 'node:child_process'

let sha = 'dev'
try { sha = execSync('git rev-parse --short HEAD').toString().trim() } catch { /* not a git checkout */ }
const d = new Date()
const BUILD = `${d.toISOString().slice(5, 10).replace('-', '')}.${d.toISOString().slice(11, 16).replace(':', '')}-${sha}`

// base './' makes the build work on GitHub Pages (sub-path) and any static host.
// version.json lets an open page notice a newer deploy and reload itself.
export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(BUILD) },
  plugins: [react(), { name: 'zq-version', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD }) }) } }],
})
