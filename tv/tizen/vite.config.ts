import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import vue2 from '@vitejs/plugin-vue2'
import legacy from '@vitejs/plugin-legacy'
import postcssCustomProperties from 'postcss-custom-properties'
import AutoImport from 'unplugin-auto-import/vite'
import * as vue2Compiler from 'vue/compiler-sfc'

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))

/**
 * The Samsung Tizen TV app: the same sources as the webOS app (tv/src), built
 * for Tizen 3.0 and later (2017+ TVs, down to Chromium 47):
 * - Vue 2.7 replaces Vue 3, which needs Proxy (Chromium 49+). Same
 *   Composition API and `<script setup>`; mount-vue2.ts starts it.
 * - @vitejs/plugin-legacy compiles to ES5 and adds core-js polyfills.
 * - CSS variables (Chromium 49+) are resolved to their values.
 *
 * Its tools live here (tv/tizen/package.json), away from the root, so Vue 2's
 * compiler never replaces Vue 3's. Build with `scripts/tv.sh tizen`.
 */

const local = (path: string) => here(`node_modules/${path}`)

/**
 * Packaged apps load from local files, where Chromium may refuse scripts
 * marked `crossorigin`. Samsung's `webapis` (network, screensaver) load from
 * the TV's firmware.
 */
function tizenHtml(): Plugin {
  return {
    name: 'quefy-tv-tizen-html',
    enforce: 'post',
    transformIndexHtml(html) {
      return html
        .replace(/ crossorigin(?=[ >])/g, '')
        .replace(
          '<head>',
          '<head>\n    <script src="$WEBAPIS/webapis/webapis.js"></script>'
        )
    }
  }
}

export default defineConfig({
  root: here('..'),
  base: './',
  define: {
    __QUEFY_SERVER__: JSON.stringify(process.env.QUEFY_SERVER ?? ''),
    __QUEFY_TV_VERSION__: JSON.stringify(process.env.npm_package_version ?? '')
  },
  resolve: {
    alias: [
      { find: '#shared', replacement: here('../../shared') },
      { find: '~', replacement: here('../../app') },
      // The app, its components and the shared code all get this Vue 2.
      {
        find: /^vue$/,
        replacement: local('vue/dist/vue.runtime.esm.js')
      },
      { find: /^\.\/mount$/, replacement: here('../src/mount-vue2.ts') },
      {
        find: /^abortcontroller-polyfill\//,
        replacement: local('abortcontroller-polyfill/')
      }
    ]
  },
  css: {
    postcss: { plugins: [postcssCustomProperties({ preserve: false })] }
  },
  plugins: [
    vue2({ compiler: vue2Compiler }),
    legacy({
      // Tizen 3 is Chromium 47, but it allows classes only in strict mode:
      // aim lower so Babel compiles them (and spread) away as well.
      targets: ['chrome >= 45'],
      renderModernChunks: false
    }),
    tizenHtml(),
    AutoImport({
      imports: ['vue'],
      dirs: [here('../../app/composables'), here('../../app/utils')],
      dts: false
    })
  ],
  build: {
    outDir: here('dist'),
    emptyOutDir: true,
    assetsInlineLimit: 0,
    modulePreload: false,
    chunkSizeWarningLimit: 1500,
    cssTarget: 'chrome47'
  }
})
