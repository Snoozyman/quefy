import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import AutoImport from 'unplugin-auto-import/vite'

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))

/**
 * The LG webOS TV app: a packaged web app (served from file://, so it is a
 * secure context and Spotify's Web Playback SDK can use Widevine) that talks
 * to a Quefy server over the LAN. It reuses the web app's playback modules
 * and composables; Nuxt's auto-imports are provided by unplugin-auto-import.
 *
 * The app finds the server on the TV's network. QUEFY_SERVER (optional, e.g.
 * http://192.168.1.7:3000) is a server to try first.
 */
/**
 * The app loads from file://, where Chromium may refuse ES module scripts:
 * ship one classic, deferred script instead.
 */
function classicScript(): Plugin {
  return {
    name: 'quefy-tv-classic-script',
    enforce: 'post',
    transformIndexHtml(html) {
      return html
        .replace(
          /<script type="module" crossorigin src=/g,
          '<script defer src='
        )
        .replace(/ crossorigin(?=[ >])/g, '')
    }
  }
}

export default defineConfig({
  root: here('.'),
  base: './',
  define: {
    __QUEFY_SERVER__: JSON.stringify(process.env.QUEFY_SERVER ?? ''),
    __QUEFY_TV_VERSION__: JSON.stringify(process.env.npm_package_version ?? '')
  },
  resolve: {
    alias: {
      '#shared': here('../shared'),
      '~': here('../app')
    }
  },
  plugins: [
    vue(),
    classicScript(),
    AutoImport({
      imports: ['vue'],
      dirs: [here('../app/composables'), here('../app/utils')],
      dts: false,
      // Nuxt also resolves these in templates.
      vueTemplate: true
    })
  ],
  build: {
    // webOS 22 (webOS 7) runs Chromium 87.
    target: 'chrome87',
    outDir: here('dist'),
    emptyOutDir: true,
    assetsInlineLimit: 0,
    modulePreload: false,
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: { format: 'iife', inlineDynamicImports: true }
    }
  }
})
