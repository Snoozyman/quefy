<template>
  <TvServerSetup
    v-if="!server || changingServer"
    :current="changingServer ? server : undefined"
    :auto-search="!server"
    @connected="useFound"
    @cancel="changingServer = false"
  />
  <TvRoom
    v-else-if="room"
    :key="room.roomId"
    :room-id="room.roomId"
    :public-url="room.publicUrl"
    @left="onLeft"
  />
  <div v-else>
    <TvPairing
      :key="server"
      :server="server"
      @lost="searchAgain"
      @change-server="changingServer = true"
      @paired="(r) => (room = r)"
    />
    <p v-if="notice" class="notice">{{ notice }}</p>
  </div>
</template>

<script setup lang="ts">
import TvPairing from './TvPairing.vue'
import TvRoom from './TvRoom.vue'
import TvServerSetup from './TvServerSetup.vue'
import { isKey, KEYS, platform } from './platform'
import { useServer } from './server'
import { forgetRoom, savedRoom, type SavedRoom } from './storage'

const server = ref('')
const changingServer = ref(false)
const room = ref<SavedRoom | null>(null)
const notice = ref('')

function useFound(found: string) {
  if (found !== server.value) notice.value = ''
  changingServer.value = false
  useServer(found)
  // A room saved with another server is gone there: TvRoom then leaves it.
  room.value = savedRoom()
  server.value = found
}

/** The server stopped answering (it may have moved): look for it again. */
function searchAgain() {
  server.value = ''
}

function onLeft(reason: string) {
  forgetRoom()
  room.value = null
  notice.value = reason
}

/**
 * Back outside a room: leave the server screen when changing servers, else
 * close the app. In a room, TvRoom handles it.
 */
function onKey(e: KeyboardEvent) {
  if (!isKey(e, KEYS.BACK) || (room.value && !changingServer.value)) return
  e.preventDefault()
  if (changingServer.value && server.value) changingServer.value = false
  else platform.exit()
}

onMounted(() => {
  platform.setup()
  document.addEventListener('keydown', onKey)
})
onUnmounted(() => document.removeEventListener('keydown', onKey))
</script>
