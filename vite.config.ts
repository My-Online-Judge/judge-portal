import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

const isAdmin = (id: string) => id.includes('/src/pages/admin/') || id.includes('/src/components/admin/')
// Group the editor engine and its setup. Keep CodeEditor.vue as a separate dynamic entry so the bundler can emit
// its component export for both the workspace and admin importers.
const isMonaco = (id: string) =>
  id.includes('node_modules/monaco-editor') ||
  id.includes('/src/lib/monaco')

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue({ template: { compilerOptions: { isCustomElement: (tag) => tag.startsWith('sakuga-') } } }),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    },
  },
  build: {
    // scripts/check-initial-js.mjs reads the manifest to hold /problems to its initial-JS budget.
    manifest: true,
    rollupOptions: {
      output: {
        // Explicit ownership keeps shared dependencies outside the lazy admin/Monaco chunks.
        strictExecutionOrder: true,
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            { name: 'monaco', test: isMonaco, priority: 30 },
            { name: 'admin', test: isAdmin, priority: 20 },
          ],
        },
      },
    },
  },
  // Dev server only (not part of the production build): forward /api to the HTTPS edge.
  // secure: false because the edge's certificate is issued by the private OJ CA.
  server: {
    proxy: {
      '/api': {
        target: process.env.VITE_DEV_PROXY_TARGET || 'https://localhost',
        changeOrigin: true,
        secure: false,
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/__tests__/**/*.spec.ts'],
  },
})
