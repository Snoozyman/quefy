<template>
  <!-- eslint-disable-next-line vue/no-v-html -- SVG generated locally by uqr -->
  <div class="qr" v-html="svg" />
</template>

<script setup lang="ts">
import { renderSVG } from 'uqr'

const props = defineProps<{ value: string }>()
const svg = computed(() =>
  renderSVG(props.value, {
    border: 2,
    whiteColor: '#ffffff',
    blackColor: '#000000'
  })
)
</script>
