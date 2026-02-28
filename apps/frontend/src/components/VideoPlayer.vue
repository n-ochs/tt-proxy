<template>
  <div v-if="src" class="video-player">
    <video :src="src" controls autoplay aria-label="TikTok video player">
      Your browser does not support the video tag.
    </video>
  </div>
</template>

<script setup lang="ts">
defineProps<{ src: string }>();
</script>

<style scoped>
.video-player {
  border-radius: var(--radius);
  overflow: hidden;
  background: var(--surface);
  border: 1px solid var(--border);
  animation: player-in 0.35s cubic-bezier(0.25, 0.46, 0.45, 0.94);
}

video {
  display: block;
  width: 100%;
  max-height: 70vh;
  object-fit: contain;
  background: #000;
}

@keyframes player-in {
  from {
    opacity: 0;
    transform: scale(0.97);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
</style>
