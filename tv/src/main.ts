// First: in the Tizen build it brings the polyfills the rest relies on.
import { mount } from './mount'
import App from './App.vue'
import { installSpotifyFrameShim } from './spotify-frame-shim'
import './style.css'

installSpotifyFrameShim()
mount(App)
