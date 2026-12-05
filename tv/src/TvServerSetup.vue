<template>
  <main class="center">
    <h1 class="brand">Quefy</h1>

    <p v-if="busy === 'search'" class="muted">
      Looking for Quefy on your network…
    </p>
    <p v-else-if="busy === 'address'" class="muted">
      Connecting to {{ address.trim() }}…
    </p>

    <template v-else>
      <p v-if="message" :class="failed ? 'error' : 'lead'">{{ message }}</p>

      <form class="server-form" novalidate @submit.prevent="connectToAddress">
        <input
          ref="addressInput"
          v-model="address"
          class="server-input"
          @keydown.enter.prevent="connectToAddress"
          type="text"
          inputmode="url"
          autocapitalize="off"
          autocomplete="off"
          spellcheck="false"
          placeholder="quefy.example.com or 192.168.1.7:3000"
        />
        <div class="server-buttons">
          <button class="button" type="submit" :disabled="!address.trim()">
            Connect
          </button>
          <button class="button secondary" type="button" @click="search()">
            Search network
          </button>
          <button
            v-if="current"
            class="button secondary"
            type="button"
            @click="emit('cancel')"
          >
            Keep {{ shortServer(current) }}
          </button>
        </div>
      </form>
      <p class="muted">
        Type the address you open Quefy at, or search the
        {{ words.devicePossessive }} network for a server on port 3000 or 80.
      </p>
    </template>
  </main>
</template>

<script setup lang="ts">
import { shortServer } from './address'
import { isKey, KEYS, words } from './platform'
import { findServer, searchNetwork, serverAt } from './server'

const props = defineProps<{
  /** The server in use, when changing it (offers to keep it). */
  current?: string
  /** Look for a server on mount: the last one used, then the network. */
  autoSearch?: boolean
}>()
const emit = defineEmits<{ connected: [server: string]; cancel: [] }>()

/** Searches before giving up, not to flood the network. */
const ATTEMPTS = 2

const address = ref(props.current ? shortServer(props.current) : '')
const busy = ref<'search' | 'address' | null>(null)
const message = ref(props.current ? 'Choose the Quefy server.' : '')
const failed = ref(false)
const addressInput = ref<HTMLInputElement>()

function showError(text: string) {
  message.value = text
  failed.value = true
}

async function focusFirst() {
  await nextTick()
  // The address field when there is nothing to keep, else the first button.
  const target = props.current
    ? document.querySelector<HTMLElement>('.server-buttons .button')
    : addressInput.value
  target?.focus()
}

async function search({ initial = false } = {}) {
  busy.value = 'search'
  let found = initial ? await findServer() : await searchNetwork()
  for (let i = 1; i < ATTEMPTS && found.server === null; i++) {
    found = await searchNetwork()
  }
  busy.value = null
  if (found.server !== null) return emit('connected', found.server)
  showError(
    `Couldn't find a Quefy server${found.subnet ? ` on ${found.subnet}` : ''}.`
  )
  await focusFirst()
}

async function connectToAddress() {
  const input = address.value.trim()
  if (!input) return
  busy.value = 'address'
  const server = await serverAt(input)
  busy.value = null
  if (server) return emit('connected', server)
  showError(`No Quefy server answered at ${input}.`)
  await focusFirst()
}

// --- Remote: arrows move between the field and the buttons -----------------

function onKey(e: KeyboardEvent) {
  // Array.from, not spread: NodeList is iterable only from Chromium 51.
  const items = Array.from(
    document.querySelectorAll<HTMLElement>(
      '.server-form input, .server-form button:not([disabled])'
    )
  )
  const index = items.indexOf(document.activeElement as HTMLElement)
  const inField = document.activeElement === addressInput.value
  let step = 0
  if (isKey(e, KEYS.DOWN) || (isKey(e, KEYS.RIGHT) && !inField)) step = 1
  if (isKey(e, KEYS.UP) || (isKey(e, KEYS.LEFT) && !inField)) step = -1
  if (!step || !items.length) return
  e.preventDefault()
  const next = index < 0 ? 0 : (index + step + items.length) % items.length
  items[next]?.focus()
}

onMounted(() => {
  document.addEventListener('keydown', onKey)
  if (props.autoSearch) void search({ initial: true })
  else void focusFirst()
})
onUnmounted(() => document.removeEventListener('keydown', onKey))
</script>
