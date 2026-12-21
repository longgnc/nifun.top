<script setup>
import sprites from "@/assets/garden/icons.svg";
defineProps({ name: String, size: { type: Number, default: 18 }, solid: Boolean });
</script>
<template>
  <svg
    class="garden-icon"
    :width="size"
    :height="size"
    :fill="solid ? 'currentColor' : 'none'"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <use :href="sprites + '#' + name" />
  </svg>
</template>
