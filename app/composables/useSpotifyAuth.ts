import type { TokenResponse } from '#shared/types/spotify'
import { errorMessage } from '#shared/utils/error'

const STORAGE_KEY = 'quefy-spotify'
const STATE_KEY = 'quefy-spotify-oauth-state'

interface StoredAuth {
  accessToken: string
  refreshToken: string
  expiresAt: number
}

let loaded = false
/** A refresh in progress, shared by concurrent callers. */
let refreshing: Promise<boolean> | null = null
const auth = ref<StoredAuth | null>(null)
const loading = ref(false)

function load(): StoredAuth | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const data = JSON.parse(raw) as StoredAuth
      auth.value = data
      return data
    }
  } catch {
    // corrupt or unavailable storage: treat as logged out
  }
  return null
}

function save(tokens: TokenResponse) {
  const data: StoredAuth = {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiresAt: Date.now() + tokens.expiresIn * 1000 - 60_000
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  auth.value = data
}

function clear() {
  localStorage.removeItem(STORAGE_KEY)
  auth.value = null
}

export function useSpotifyAuth() {
  if (!loaded) {
    load()
    loaded = true
  }

  async function login(roomId: string) {
    loading.value = true
    try {
      const { clientId, redirectUri } = await $fetch<{
        clientId: string
        redirectUri: string
      }>('/api/spotify/client-id')
      const state = `${roomId}:${crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join('-')}`
      const scopes = [
        'streaming',
        'user-read-email',
        'user-read-private',
        'user-read-playback-state',
        'user-modify-playback-state'
      ].join(' ')
      sessionStorage.setItem(STATE_KEY, state)

      const params = new URLSearchParams({
        client_id: clientId,
        response_type: 'code',
        redirect_uri: redirectUri,
        state,
        scope: scopes
      })

      window.location.href = `https://accounts.spotify.com/authorize?${params.toString()}`
    } catch (err: unknown) {
      throw new Error(`Spotify login failed: ${errorMessage(err)}`, {
        cause: err
      })
    }
  }

  /** True (once) if `state` matches the nonce stored when login started. */
  function consumeOAuthState(state: string | null): boolean {
    const expected = sessionStorage.getItem(STATE_KEY)
    sessionStorage.removeItem(STATE_KEY)
    return !!state && !!expected && state === expected
  }

  function logout() {
    clear()
  }

  const isAuthenticated = computed(() => {
    if (!auth.value) return false
    return Date.now() < auth.value.expiresAt
  })

  /** Logged in, possibly with an expired access token that can be refreshed. */
  const hasSession = computed(() => !!auth.value?.refreshToken)

  function refreshToken(): Promise<boolean> {
    const refresh = auth.value?.refreshToken
    if (!refresh) return Promise.resolve(false)
    refreshing ??= $fetch<TokenResponse>('/api/spotify/refresh', {
      method: 'POST',
      body: { refreshToken: refresh }
    })
      .then((tokens) => {
        save(tokens)
        return true
      })
      .catch(() => {
        clear()
        return false
      })
      .finally(() => {
        refreshing = null
      })
    return refreshing
  }

  function getAccessToken(): string | null {
    if (!auth.value) return null
    if (Date.now() >= auth.value.expiresAt) return null
    return auth.value.accessToken
  }

  return {
    auth: readonly(auth),
    loading: readonly(loading),
    isAuthenticated,
    hasSession,
    login,
    consumeOAuthState,
    logout,
    refreshToken,
    getAccessToken,
    save,
    load
  }
}
