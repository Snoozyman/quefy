<template>
  <UCard :ui="{ body: 'space-y-3' }">
    <div class="flex items-start gap-2">
      <UIcon name="i-lucide-cast" class="mt-0.5 size-4 shrink-0 text-muted" />
      <div class="space-y-0.5">
        <p class="text-sm font-medium text-highlighted">
          Play on a TV or computer
        </p>
        <p class="text-xs text-muted">
          Open the Quefy app there and type the code it shows.
        </p>
      </div>
    </div>
    <form class="flex gap-2" @submit.prevent="pair">
      <UInput
        v-model="code"
        class="flex-1"
        placeholder="6-character code"
        autocomplete="off"
        autocapitalize="characters"
        spellcheck="false"
        :maxlength="CODE_LENGTH"
        :ui="{
          base: 'font-mono uppercase tracking-widest placeholder:font-sans placeholder:normal-case placeholder:tracking-normal'
        }"
        aria-label="Pairing code"
      />
      <UButton
        type="submit"
        trailing-icon="i-lucide-arrow-right"
        :disabled="normalized.length !== CODE_LENGTH"
      >
        Pair
      </UButton>
    </form>
  </UCard>
</template>

<script lang="ts" setup>
/** A TV or desktop app's pairing code is six characters (server/utils/tv-pairing.ts). */
const CODE_LENGTH = 6

const props = defineProps<{ roomId: string }>()
const router = useRouter()

const code = ref('')
const normalized = computed(() => code.value.replace(/\s+/g, '').toUpperCase())

/** The pair page sends the room, with this one preselected. */
function pair() {
  if (normalized.value.length !== CODE_LENGTH) return
  void router.push({
    path: `/app/pair/${encodeURIComponent(normalized.value)}`,
    query: { room: props.roomId }
  })
}
</script>
