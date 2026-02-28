<template>
  <main>
    <h1>TikTok Clean Viewer</h1>
    <UrlInput :loading="loading" @submit="fetchVideo" />
    <div v-if="loading" role="status" aria-live="polite">Loading video…</div>
    <div v-else-if="error" role="alert">{{ error }}
      <button @click="error = null">Try again</button>
    </div>
    <VideoPlayer v-else-if="videoSrc" :src="videoSrc" />
  </main>
</template>

<script setup lang="ts">
import UrlInput from "./components/UrlInput.vue";
import VideoPlayer from "./components/VideoPlayer.vue";
import { useVideoFetch } from "./composables/useVideoFetch";

const { loading, error, videoSrc, fetchVideo } = useVideoFetch();
</script>
