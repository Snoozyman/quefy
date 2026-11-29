<template>
  <div>
    <div
      v-if="!processing && !spotifyAuth.isAuthenticated.value && isHost"
      class="flex items-center gap-3 rounded-xl border border-default px-4 py-3"
    >
      <UIcon name="i-simple-icons-spotify" class="size-5 shrink-0 text-[#1DB954]" />
      <p class="min-w-0 grow text-sm text-muted">
        Connect Spotify to add and play Spotify tracks
        <span class="text-dimmed">(Premium)</span>
      </p>
      <UButton
        color="neutral"
        variant="outline"
        size="sm"
        :loading="spotifyAuth.loading.value"
        @click="connect"
      >
        Connect
      </UButton>
    </div>

    <div
      v-if="processing"
      class="rounded-xl border border-default px-4 py-3"
    >
      <div class="flex items-center gap-3">
        <UIcon
          name="i-lucide-loader-circle"
          class="size-5 animate-spin text-muted"
        />
        <span class="text-sm">Connecting to Spotify...</span>
      </div>
    </div>

    <div
      v-if="spotifyError && spotifyAuth.isAuthenticated.value && !processing"
      class="rounded-xl border border-warning/30 bg-warning/5 p-4 space-y-3"
    >
      <p class="text-sm">
        {{ spotifyError }}
      </p>
      <div class="flex gap-2">
        <UButton size="sm" color="warning" @click="retryPlayerInit">
          Retry
        </UButton>
        <UButton size="sm" color="neutral" variant="outline" @click="reconnect">
          Reconnect
        </UButton>
      </div>
    </div>

    <p v-else-if="spotifyError" class="text-sm text-red-500">
      {{ spotifyError }}
    </p>
  </div>
</template>

<script lang="ts" setup>
import { errorMessage } from '#shared/utils/error'
const props = defineProps<{
  roomId: string
}>()

const emit = defineEmits<{
  'player-ready': []
  'host-verified': [value: boolean]
}>()

const spotifyAuth = useSpotifyAuth()
const spotifyPlayer = useSpotifyPlayer()
const processing = ref(false)
const spotifyError = ref('')

const storageHostData = ref<{ roomId: string; hostToken: string } | null>(null)
const hosts = JSON.parse(localStorage.getItem('quefy-hosts') || '{}')
const hostToken = hosts[props.roomId]
if (hostToken) {
  storageHostData.value = { roomId: props.roomId, hostToken }
}

const isHost = computed(
  () =>
    storageHostData.value?.roomId === props.roomId &&
    !!storageHostData.value?.hostToken
)

async function connect() {
  processing.value = true
  try {
    await spotifyAuth.login(props.roomId)
  } catch (err: unknown) {
    spotifyError.value = errorMessage(err, 'Failed to connect to Spotify')
    processing.value = false
  }
}

async function initSpotifyPlayer() {
  const token = spotifyAuth.getAccessToken()
  processing.value = false
  if (!token) {
    spotifyError.value = 'Spotify session expired. Reconnect Spotify.'
    return
  }
  processing.value = true
  spotifyError.value = ''
  const ok = await spotifyPlayer.init(token)
  processing.value = false
  if (ok) {
    emit('player-ready')
  } else {
    spotifyError.value =
      spotifyPlayer.error.value || 'Failed to init Spotify player'
  }
}

function retryPlayerInit() {
  spotifyError.value = ''
  initSpotifyPlayer()
}

function reconnect() {
  spotifyError.value = ''
  if (storageHostData.value?.hostToken) {
    $fetch(`/api/room/${props.roomId}/spotify-disconnect`, {
      method: 'POST',
      body: { hostToken: storageHostData.value.hostToken }
    }).catch(() => {})
  }
  spotifyAuth.logout()
}

async function verifyHost() {
  if (!storageHostData.value?.hostToken) return
  try {
    const res = await $fetch<{ isHost: boolean }>('/api/auth/verify-host', {
      method: 'POST',
      body: { roomId: props.roomId, hostToken: storageHostData.value.hostToken }
    })
    if (res.isHost) emit('host-verified', true)
  } catch {
    // background check; guests simply stay guests
  }
}

async function handleOAuthCallback() {
  const params = new URLSearchParams(window.location.hash.slice(1))
  window.history.replaceState({}, '', `/app/room/${props.roomId}`)

  if (!spotifyAuth.consumeOAuthState(params.get('state'))) {
    spotifyError.value =
      'Spotify login could not be verified (state mismatch). Click Connect to try again.'
    return
  }

  const spotifyErr = params.get('spotify_error')
  if (spotifyErr) {
    spotifyError.value = `Spotify login failed: ${spotifyErr}`
    return
  }

  const accessToken = params.get('access_token')
  const refreshToken = params.get('refresh_token')
  const expiresIn = params.get('expires_in')

  if (!accessToken || !refreshToken || !expiresIn) return

  processing.value = true
  spotifyError.value = ''

  try {
    spotifyAuth.save({
      accessToken,
      refreshToken,
      expiresIn: parseInt(expiresIn, 10)
    })

    await verifyHost()

    await initSpotifyPlayer()
  } catch (err: unknown) {
    processing.value = false
    spotifyError.value = errorMessage(
      err,
      'Failed to complete Spotify authentication'
    )
  }
}

onMounted(() => {
  const hash = new URLSearchParams(window.location.hash.slice(1))
  if (hash.has('access_token') || hash.has('spotify_error')) {
    handleOAuthCallback()
    return
  }
  verifyHost()
  if (spotifyPlayer.isReady.value) return
  if (spotifyAuth.isAuthenticated.value) {
    initSpotifyPlayer()
  } else if (spotifyAuth.hasSession.value) {
    // The access token expired (it lasts an hour); renew it instead of
    // asking the host to connect again.
    processing.value = true
    spotifyAuth.refreshToken().then((ok) => {
      if (ok) initSpotifyPlayer()
      else processing.value = false
    })
  }
})
</script>
