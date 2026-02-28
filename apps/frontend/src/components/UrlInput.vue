<template>
  <form @submit.prevent="onSubmit" class="input-form" role="search" aria-label="TikTok URL input">
    <label for="url-input" class="sr-only">TikTok URL</label>
    <div class="input-wrapper" :class="{ focused, error: !!validationError }">
      <svg class="input-icon" width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
        <path d="M2 9a7 7 0 1 1 14 0A7 7 0 0 1 2 9z" stroke="currentColor" stroke-width="1.3" />
        <path d="M7.5 6v6l5-3-5-3z" fill="currentColor" />
      </svg>
      <input
        id="url-input"
        v-model="url"
        type="url"
        placeholder="Paste a TikTok link…"
        aria-describedby="url-error"
        @focus="focused = true"
        @blur="focused = false"
      />
      <button type="submit" :disabled="loading" class="submit-btn">
        <span v-if="loading" class="btn-spinner" />
        <span v-else>Watch</span>
      </button>
    </div>
    <Transition name="slide">
      <p v-if="validationError" id="url-error" class="error-msg" role="alert">
        {{ validationError }}
      </p>
    </Transition>
  </form>
</template>

<script setup lang="ts">
import { ref } from "vue";

const TIKTOK_URL_RE = /^https?:\/\/(www\.)?tiktok\.com\/(t\/[\w]+\/?|@[\w.]+\/video\/\d+)/;

const props = defineProps<{ loading: boolean }>();
const emit = defineEmits<{ submit: [url: string] }>();

const url = ref("");
const validationError = ref<string | null>(null);
const focused = ref(false);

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

<style scoped>
.input-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.input-wrapper {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 4px 4px 4px 14px;
  transition: border-color var(--transition), box-shadow var(--transition);
}

.input-wrapper.focused {
  border-color: var(--border-focus);
  box-shadow: 0 0 0 3px rgba(94, 92, 230, 0.15);
}

.input-wrapper.error {
  border-color: var(--error);
  box-shadow: 0 0 0 3px rgba(255, 69, 58, 0.1);
}

.input-icon {
  flex-shrink: 0;
  color: var(--text-secondary);
}

input {
  flex: 1;
  background: none;
  border: none;
  outline: none;
  color: var(--text);
  font-family: var(--font);
  font-size: 0.9375rem;
  padding: 10px 0;
  min-width: 0;
}

input::placeholder {
  color: var(--text-secondary);
  opacity: 0.6;
}

.submit-btn {
  flex-shrink: 0;
  background: var(--accent);
  color: white;
  border: none;
  border-radius: var(--radius-sm);
  padding: 10px 20px;
  font-family: var(--font);
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  transition: background var(--transition), transform var(--transition);
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 80px;
}

.submit-btn:hover:not(:disabled) {
  background: var(--accent-hover);
}

.submit-btn:active:not(:disabled) {
  transform: scale(0.97);
}

.submit-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: white;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.error-msg {
  font-size: 0.8125rem;
  color: var(--error);
  padding-left: 14px;
}

/* Transition */
.slide-enter-active,
.slide-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.slide-enter-from,
.slide-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
