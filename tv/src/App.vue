<template>
  <main v-if="!server" class="center">
    <h1 class="brand">Quefy</h1>
    <p v-if="searching" class="muted">Looking for Quefy on your network…</p>
    <template v-else>
      <p class="error">
        Couldn't find a Quefy server{{ subnet ? ` on ${subnet}` : '' }}.
      </p>
      <p class="muted">
        Make sure it runs on the same network as the TV (port 3000 or 80).
      </p>
      <button ref="retryButton" class="button" @click="connect">
        Search again
      </button>
    </template>
  </main>
  <TvRoom
    v-else-if="room"
    :key="room.roomId"
    :room-id="room.roomId"
    :public-url="room.publicUrl"
    @left="onLeft"
  />
  <div v-else>
    <TvPairing :server="server" @lost="connect" @paired="(r) => (room = r)" />
    <p v-if="notice" class="notice">{{ notice }}</p>
  </div>
</template>

<script setup lang="ts">
import TvPairing from './TvPairing.vue'
import TvRoom from './TvRoom.vue'
import { findServer, useServer } from './server'
import { forgetRoom, savedRoom, type SavedRoom } from './storage'

/** Searches before giving up and offering a button, not to flood the network. */
const ATTEMPTS = 2

const server = ref('')
const searching = ref(true)
const subnet = ref<string | null>(null)
const room = ref<SavedRoom | null>(null)
const notice = ref('')
const retryButton = ref<HTMLButtonElement>()

let busy = false

/** Find the server (again: it may have moved), then show the room or pairing. */
async function connect() {
  if (busy) return
  busy = true
  server.value = ''
  searching.value = true
  let found = await findServer()
  for (let i = 1; i < ATTEMPTS && found.server === null; i++) {
    found = await findServer()
  }
  searching.value = false
  busy = false
  if (found.server === null) {
    subnet.value = found.subnet
    // The remote's OK key presses the focused button.
    await nextTick()
    retryButton.value?.focus()
    return
  }
  useServer(found.server)
  room.value = savedRoom()
  server.value = found.server
}

function onLeft(reason: string) {
  forgetRoom()
  room.value = null
  notice.value = reason
}

const BACK_KEY = 461

/** Back outside a room closes the app (in a room, TvRoom handles it). */
function onKey(e: KeyboardEvent) {
  if (e.keyCode !== BACK_KEY || room.value) return
  e.preventDefault()
  window.close()
}

onMounted(() => {
  document.addEventListener('keydown', onKey)
  void connect()
})
onUnmounted(() => document.removeEventListener('keydown', onKey))
</script>
