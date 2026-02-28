<template>
  <main class="app">
    <div class="container">
      <header class="header">
        <div class="logo">
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <rect width="32" height="32" rx="8" fill="#5e5ce6" />
            <path d="M10 22V10l12 6-12 6z" fill="white" />
          </svg>
          <h1>Clean Viewer</h1>
        </div>
        <p class="tagline">Watch TikTok videos without the clutter</p>
      </header>

      <UrlInput :loading="loading" @submit="fetchVideo" />

      <Transition name="fade" mode="out-in">
        <div v-if="loading" class="state-card loading-state" role="status" aria-live="polite">
          <div class="spinner" />
          <span>Fetching your video…</span>
        </div>

        <div v-else-if="error" class="state-card error-state" role="alert">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <circle cx="10" cy="10" r="9" stroke="currentColor" stroke-width="1.5" />
            <path d="M10 6v5M10 13.5v.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
          </svg>
          <span>{{ error }}</span>
          <button class="retry-btn" @click="error = null">Try again</button>
        </div>

        <VideoPlayer v-else-if="videoSrc" :src="videoSrc" />
      </Transition>

      <footer class="footer">
        <p>Paste a TikTok link above to watch it clean</p>
      </footer>
    </div>
  </main>
</template>

<script setup lang="ts">
import UrlInput from "./components/UrlInput.vue";
import VideoPlayer from "./components/VideoPlayer.vue";
import { useVideoFetch } from "./composables/useVideoFetch";

const { loading, error, videoSrc, fetchVideo } = useVideoFetch();
</script>

<style scoped>
.app {
  width: 100%;
  max-width: 560px;
  padding: 24px 20px;
}

.container {
  display: flex;
  flex-direction: column;
  gap: 32px;
}

.header {
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.logo {
  display: flex;
  align-items: center;
  gap: 12px;
}

.logo h1 {
  font-size: 1.5rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--text);
}

.tagline {
  font-size: 0.875rem;
  color: var(--text-secondary);
}

/* States */
.state-card {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 16px 20px;
  border-radius: var(--radius);
  font-size: 0.875rem;
}

.loading-state {
  background: var(--surface);
  border: 1px solid var(--border);
  color: var(--text-secondary);
}

.error-state {
  background: var(--error-bg);
  border: 1px solid rgba(255, 69, 58, 0.2);
  color: var(--error);
}

.retry-btn {
  margin-left: auto;
  background: none;
  border: 1px solid rgba(255, 69, 58, 0.3);
  color: var(--error);
  padding: 4px 12px;
  border-radius: var(--radius-sm);
  font-size: 0.8125rem;
  font-family: var(--font);
  cursor: pointer;
  transition: background var(--transition);
}

.retry-btn:hover {
  background: rgba(255, 69, 58, 0.15);
}

/* Spinner */
.spinner {
  width: 18px;
  height: 18px;
  border: 2px solid var(--border);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Transitions */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}

.fade-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

.fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

/* Footer */
.footer {
  text-align: center;
}

.footer p {
  font-size: 0.75rem;
  color: var(--text-secondary);
  opacity: 0.6;
}
</style>
