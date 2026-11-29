import { createApp } from 'vue'
import App from './App.vue'
import { serverUrl, useServer } from './server'
import { installSpotifyFrameShim } from './spotify-frame-shim'
import './style.css'

useServer(serverUrl())
installSpotifyFrameShim()

const app = createApp(App)
// AudioPlayer.vue draws its controls with the web app's PlayerCard (Nuxt UI);
// the TV draws its own, so that part renders nothing here.
app.component('RoomPlayerCard', { render: () => null })
app.mount('#app')
