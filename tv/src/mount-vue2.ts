// Polyfills for Tizen 3's Chromium 47 (syntax and core-js polyfills come
// from @vitejs/plugin-legacy). AbortController arrived in Chromium 66; the
// fetch patch makes aborting reject the request.
import 'abortcontroller-polyfill/dist/polyfill-patch-fetch'
import Vue from 'vue'

/**
 * Start the app with Vue 2.7 (Tizen): the same Composition API and
 * `<script setup>`, built on getters and setters instead of Proxy. Replaces
 * mount.ts in the Tizen build.
 */
export function mount(App: unknown) {
  // See mount.ts: the web app's player controls render nothing on the TV.
  Vue.component('RoomPlayerCard', { render: (h) => h() })
  new Vue({ render: (h) => h(App as never) }).$mount('#app')
}
