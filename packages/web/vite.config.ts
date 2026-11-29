import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

/** Chunk name → the packages in it. */
const LIBRARY_CHUNKS: Array<[string, RegExp]> = [
  // Vite's own helpers too (its dynamic-import preloader, CommonJS interop): left to Rollup they join
  // the first manual chunk that uses them, and the app's entry would load the page editor with them.
  ['vendor', /node_modules\/(react|react-dom|scheduler|react-router|@tanstack)\/|^\0/],
  ['zod', /node_modules\/zod\//],
  // The page editor (MarkdownEditor, loaded with the first page): math, the framework its menus are
  // written in, and the editing core.
  ['katex', /node_modules\/katex\//],
  ['editor-ui', /node_modules\/@vue\//],
  ['prosemirror', /node_modules\/prosemirror-[\w-]+\//],
  ['milkdown', /node_modules\/@milkdown\//],
  // CodeMirror's core, shared by the code editor and the page editor's code blocks (not its languages,
  // which load on demand).
  [
    'codemirror',
    /node_modules\/(@codemirror\/(view|state|language|commands|autocomplete|search|lint)|@lezer\/(common|highlight)|@marijn\/find-cluster-break|style-mod|w3c-keyname|crelt)\//,
  ],
]

// Same layout as production: kovar's API under /kovar/api, its build under /kovar/assets, and every
// other path (opencode's chat UI and its API) forwarded through the API server to opencode.
// KOVAR_API_PORT: a second dev copy (`pnpm dev:preview`) talks to its own api.
const api = { target: `http://127.0.0.1:${process.env.KOVAR_API_PORT || 3001}`, ws: true }

export default defineConfig({
  plugins: [react({ babel: { plugins: [['babel-plugin-react-compiler', { target: '19' }]] } })],
  build: {
    assetsDir: 'kovar/assets',
    rollupOptions: {
      output: {
        // Libraries change less often than the app: their own chunks stay cached across deploys, and
        // no chunk passes Vite's 500 kB warning. Only libraries loaded as a whole are grouped here:
        // grouping CodeMirror by hand pulls in every language it otherwise loads on demand.
        manualChunks: (id) => LIBRARY_CHUNKS.find(([, test]) => test.test(id))?.[0],
      },
    },
  },
  server: {
    port: Number(process.env.KOVAR_WEB_PORT || 5173),
    proxy: {
      '/kovar/api': api,
      // Anything that isn't the app itself or Vite's dev files.
      // Not "/" itself (with or without a query): that's the app, and Vite's own HMR websocket.
      // Not the app's pages either (/w/…, /login): Vite serves index.html for those.
      '^/(?!(?:w|login|invite|kovar|src|node_modules|@vite|@react-refresh|@id|@fs|__vite[^/?]*)(?:[/?]|$))[^?]': api,
    },
  },
  test: {
    environment: 'node',
    // Calendar math is wall-clock; pin a zone with DST so day/week edges are exercised.
    env: { TZ: 'Europe/Paris' },
    setupFiles: ['./src/test/setup.ts'],
    // Node's own localStorage (experimental, file-less) warns whenever jsdom's replaces it.
    execArgv: ['--no-experimental-webstorage'],
    restoreMocks: true,
  },
})
