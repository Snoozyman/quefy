<template>
  <main v-if="!server" class="center">
    <h1 class="brand">Quefy</h1>
    <p class="error">
      No Quefy server is set. Rebuild the app with QUEFY_SERVER, e.g.
      QUEFY_SERVER=http://192.168.1.7:3000 bun run tv:install
    </p>
  </main>
  <TvRoom
    v-else-if="room"
    :key="room.roomId"
    :room-id="room.roomId"
    :public-url="room.publicUrl"
    @left="onLeft"
  />
  <div v-else>
    <TvPairing :server="server" @paired="(r) => (room = r)" />
    <p v-if="notice" class="notice">{{ notice }}</p>
  </div>
</template>

<script setup lang="ts">
import TvPairing from './TvPairing.vue'
import TvRoom from './TvRoom.vue'
import { serverUrl } from './server'
import { forgetRoom, savedRoom, type SavedRoom } from './storage'

const server = serverUrl()
const room = ref<SavedRoom | null>(savedRoom())
const notice = ref('')

function onLeft(reason: string) {
  forgetRoom()
  room.value = null
  notice.value = reason
}
</script>
