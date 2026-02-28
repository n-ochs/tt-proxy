<template>
  <form @submit.prevent="onSubmit" role="search" aria-label="TikTok URL input">
    <label for="url-input">TikTok URL</label>
    <input
      id="url-input"
      v-model="url"
      type="url"
      placeholder="https://www.tiktok.com/t/..."
      aria-describedby="url-error"
    />
    <button type="submit" :disabled="loading">Watch</button>
    <p v-if="validationError" id="url-error" role="alert">{{ validationError }}</p>
  </form>
</template>

<script setup lang="ts">
import { ref } from "vue";

const TIKTOK_URL_RE = /^https?:\/\/(www\.)?tiktok\.com\/(t\/[\w]+\/?|@[\w.]+\/video\/\d+)/;

const props = defineProps<{ loading: boolean }>();
const emit = defineEmits<{ submit: [url: string] }>();

const url = ref("");
const validationError = ref<string | null>(null);

function onSubmit() {
  validationError.value = null;
  const trimmed = url.value.trim();
  if (!trimmed) {
    validationError.value = "A URL is required.";
    return;
  }
  if (!TIKTOK_URL_RE.test(trimmed)) {
    validationError.value = "Not a valid TikTok link.";
    return;
  }
  emit("submit", trimmed);
}
</script>
