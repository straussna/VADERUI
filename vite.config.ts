import { readdirSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { defineConfig, Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

/** Names the standalone page dist/VADER.html. */
function standalonePageName(): Plugin {
  return {
    name: 'vader-standalone-page-name',
    enforce: 'post',
    generateBundle(_, bundle) {
      const page = bundle['index.html']
      if (page) page.fileName = 'VADER.html'
    },
  }
}

const HOST_FILES = 'standalone/bin/Release/net10.0/publish/wwwroot/_framework'

/**
 * Serves `virtual:standalone-host`: the files of the published WebAssembly host
 * (standalone/) by name, each gzipped and base64-encoded.
 */
function standaloneHost(): Plugin {
  const id = 'virtual:standalone-host'
  return {
    name: 'vader-standalone-host',
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load(resolved) {
      if (resolved !== `\0${id}`) return
      const files = readdirSync(HOST_FILES).map((name) => [
        name,
        gzipSync(readFileSync(`${HOST_FILES}/${name}`), { level: 9 }).toString('base64'),
      ])
      return `export default ${JSON.stringify(Object.fromEntries(files))}`
    },
  }
}

// https://vitejs.dev/config/
// `--mode standalone` (npm run build) writes the standalone page, dist/VADER.html,
// which runs the SoluteTransport library in the page as WebAssembly; the dev server calls the API.
export default defineConfig(({ mode }) => ({
  plugins: [react(), standaloneHost(), ...(mode === 'standalone' ? [viteSingleFile(), standalonePageName()] : [])],
  server: {
    watch: {
      // The .NET projects' files; the API's build output is locked while it runs.
      ignored: ['**/api/**', '**/standalone/**'],
    },
  },
}))
