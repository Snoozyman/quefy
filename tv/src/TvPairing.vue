<template>
  <main class="center">
    <h1 class="brand">Quefy</h1>
    <template v-if="pairing">
      <QrCode class="pair-qr" :value="pairing.url" />
      <p class="lead">
        Scan with the phone that hosts your room to play it on this
        {{ words.device }}.
      </p>
      <p class="muted">
        Or enter <strong class="pair-code">{{ pairing.code }}</strong> in your
        room's page, or open <strong>{{ shortUrl }}</strong>
      </p>
    </template>
    <p v-else-if="!error" class="muted">Connecting to {{ server }}…</p>
    <p v-if="error" class="error">{{ error }}</p>
    <div class="server-line">
      <span class="muted">Server: {{ shortServer(server) }}</span>
      <button
        ref="changeButton"
        class="button small secondary"
        @click="emit('change-server')"
      >
        Change server
      </button>
    </div>
  </main>
</template>

<script setup lang="ts">
import { errorMessage } from '#shared/utils/error'
import type { SavedRoom } from './storage'
import { saveHandoff } from './storage'
import QrCode from './QrCode.vue'
import { shortServer } from './address'
import { isKey, KEYS, words } from './platform'

defineProps<{ server: string }>()
const emit = defineEmits<{
  paired: [room: SavedRoom]
  lost: []
  'change-server': []
}>()

/** Failed tries before searching the network again: the server may have moved. */
const MAX_FAILURES = 3

interface Pairing {
  code: string
  secret: string
  expiresAt: number
  url: string
}

type PollResult =
  | { status: 'pending' }
  | {
      status: 'paired'
      roomId: string
      hostToken: string
      spotify: {
        accessToken: string
        refreshToken: string
        expiresAt: number
      } | null
    }

const pairing = ref<Pairing | null>(null)
const error = ref('')
const shortUrl = computed(
  () => pairing.value?.url.replace(/^https?:\/\//, '') ?? ''
)
let timer: ReturnType<typeof setTimeout> | undefined
let stopped = false
let failures = 0

async function start() {
  clearTimeout(timer)
  try {
    pairing.value = await $fetch<Pairing>('/api/tv/pair', {
      method: 'POST',
      body: { deviceId: getDeviceId(), name: words.deviceName }
    })
    error.value = ''
    failures = 0
    schedule(2000)
  } catch (err: unknown) {
    pairing.value = null
    if (++failures >= MAX_FAILURES) return emit('lost')
    error.value = `Can't reach Quefy: ${errorMessage(err)}. Retrying…`
    schedule(5000, true)
  }
}

function schedule(ms: number, restart = false) {
  if (stopped) return
  timer = setTimeout(() => void (restart ? start() : poll()), ms)
}

async function poll() {
  const p = pairing.value
  if (!p) return start()
  // Start a fresh code shortly before this one expires.
  if (Date.now() > p.expiresAt - 30_000) return start()
  try {
    const res = await $fetch<PollResult>(`/api/tv/pair/${p.code}`, {
      query: { secret: p.secret }
    })
    failures = 0
    if (res.status === 'paired') {
      const room = { roomId: res.roomId, publicUrl: new URL(p.url).origin }
      saveHandoff(room, res.hostToken, res.spotify)
      emit('paired', room)
      return
    }
    schedule(2000)
  } catch (err: unknown) {
    const status = (err as { statusCode?: number })?.statusCode
    if (status === 404) return start()
    if (++failures >= MAX_FAILURES) return emit('lost')
    error.value = `Lost the server: ${errorMessage(err)}. Retrying…`
    schedule(5000)
  }
}

const changeButton = ref<HTMLButtonElement>()

/** Up or down selects Change server; OK then presses it. */
function onKey(e: KeyboardEvent) {
  if (!isKey(e, KEYS.UP) && !isKey(e, KEYS.DOWN)) return
  e.preventDefault()
  changeButton.value?.focus()
}

onMounted(() => {
  document.addEventListener('keydown', onKey)
  void start()
})
onUnmounted(() => {
  document.removeEventListener('keydown', onKey)
  stopped = true
  clearTimeout(timer)
})
</script>
