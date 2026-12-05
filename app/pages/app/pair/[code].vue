<template>
  <div class="h-dvh overflow-y-auto pb-16">
    <div class="mx-auto w-full max-w-md px-4 py-10 sm:py-16">
      <div class="mb-8 space-y-2 text-center">
        <UIcon name="i-lucide-cast" class="size-10 text-primary" />
        <h1 class="text-2xl font-bold tracking-tight text-highlighted">
          Play on {{ tvName }}
        </h1>
        <p class="text-sm text-muted">
          The {{ device }} plays the music; this device stays a remote.
        </p>
      </div>

      <UCard v-if="loading" class="text-center text-sm text-muted">
        Checking the code…
      </UCard>

      <UAlert
        v-else-if="codeError"
        color="error"
        variant="soft"
        icon="i-lucide-circle-alert"
        :description="codeError"
      />

      <UCard v-else-if="!rooms.length" :ui="{ body: 'space-y-4 text-center' }">
        <p class="text-sm text-muted">
          This device doesn't host a room yet. Create one, then enter the
          {{ device }}'s code again.
        </p>
        <UButton to="/app/room" trailing-icon="i-lucide-arrow-right">
          Create a room
        </UButton>
      </UCard>

      <UCard v-else :ui="{ body: 'space-y-5' }">
        <URadioGroup
          v-model="selected"
          legend="Room"
          :items="rooms.map((r) => ({ label: r.title, description: r.id, value: r.id }))"
        />

        <p class="flex items-start gap-2 text-xs text-muted">
          <UIcon name="i-simple-icons-spotify" class="mt-0.5 size-3.5 shrink-0" />
          <span v-if="spotifyAuth.hasSession.value">
            Your Spotify sign-in goes to the {{ device }} too, so it can play
            Spotify songs.
          </span>
          <span v-else>
            This device isn't signed in to Spotify, so the {{ device }} can only play
            YouTube and SoundCloud songs. Connect Spotify in the room first to
            include it.
          </span>
        </p>

        <UAlert v-if="error" color="error" variant="soft" :description="error" />

        <UButton
          block
          size="lg"
          icon="i-lucide-cast"
          :loading="sending"
          :disabled="!selected"
          @click="send"
        >
          Play on {{ tvName }}
        </UButton>
      </UCard>
    </div>
  </div>
</template>

<script lang="ts" setup>
import type { RoomState } from '#shared/types/room'
import { errorMessage } from '#shared/utils/error'

const route = useRoute()
const router = useRouter()
const code = String(route.params.code ?? '').toUpperCase()
const spotifyAuth = useSpotifyAuth()

const loading = ref(true)
const codeError = ref('')
const error = ref('')
const sending = ref(false)
const tvName = ref('TV')
/** The player's name in sentences: "TV", or a desktop's "Computer" as "computer". */
const device = computed(() =>
  tvName.value === 'TV' ? 'TV' : tvName.value.toLowerCase()
)
const rooms = ref<Array<{ id: string; title: string; createdAt: number }>>([])
const selected = ref('')

function hostTokens(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem('quefy-hosts') || '{}')
  } catch {
    return {}
  }
}

onMounted(async () => {
  try {
    const tv = await $fetch<{ name: string }>(`/api/tv/pair/${code}`)
    tvName.value = tv.name
  } catch (err: unknown) {
    codeError.value = errorMessage(err, 'This code is not valid.')
    loading.value = false
    return
  }

  // Rooms this device hosts that still exist, newest first.
  const found = await Promise.all(
    Object.keys(hostTokens()).map((id) =>
      $fetch<RoomState>(`/api/room/${id}`).catch(() => null)
    )
  )
  rooms.value = found
    .filter((r): r is RoomState => !!r)
    .map((r) => ({ id: r.id, title: r.title, createdAt: r.createdAt }))
    .sort((a, b) => b.createdAt - a.createdAt)
  // A room's own page sends its id (RoomPairDevice); else the newest.
  const wanted = String(route.query.room ?? '')
  selected.value =
    rooms.value.find((r) => r.id === wanted)?.id ?? rooms.value[0]?.id ?? ''
  loading.value = false
})

async function send() {
  const roomId = selected.value
  const hostToken = hostTokens()[roomId]
  if (!roomId || !hostToken) return
  sending.value = true
  error.value = ''
  try {
    // Hand over a fresh access token when the stored one has expired.
    if (spotifyAuth.hasSession.value && !spotifyAuth.isAuthenticated.value) {
      await spotifyAuth.refreshToken()
    }
    const auth = spotifyAuth.auth.value
    await $fetch(`/api/tv/pair/${code}/claim`, {
      method: 'POST',
      body: {
        roomId,
        hostToken,
        spotify: auth
          ? {
              accessToken: auth.accessToken,
              refreshToken: auth.refreshToken,
              expiresAt: auth.expiresAt
            }
          : null
      }
    })
    await router.push(`/app/room/${roomId}`)
  } catch (err: unknown) {
    error.value = `Could not send the room to the ${device.value}: ${errorMessage(err)}`
  } finally {
    sending.value = false
  }
}
</script>
