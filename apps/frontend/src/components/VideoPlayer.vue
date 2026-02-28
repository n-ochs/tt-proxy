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
