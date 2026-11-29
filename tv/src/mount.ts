import { createApp, type Component } from 'vue'

/**
 * Start the app with Vue 3 (webOS). The Tizen build swaps this module for
 * mount-vue2.ts: older Samsung TVs lack the Proxy that Vue 3 needs.
 */
export function mount(App: Component) {
  const app = createApp(App)
  // AudioPlayer.vue draws its controls with the web app's PlayerCard (Nuxt
  // UI); the TV draws its own, so that part renders nothing here.
  app.component('RoomPlayerCard', { render: () => null })
  app.mount('#app')
}
