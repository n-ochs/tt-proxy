import { ref, onUnmounted } from "vue";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:3001";

export function useVideoFetch() {
  const loading = ref(false);
  const error = ref<string | null>(null);
  const videoSrc = ref<string | null>(null);

  // Track blob URLs so we can revoke them to free memory
  let currentBlobUrl: string | null = null;

  function revokePreviousBlob() {
    if (currentBlobUrl) {
      URL.revokeObjectURL(currentBlobUrl);
      currentBlobUrl = null;
    }
  }

  async function fetchVideo(url: string) {
    loading.value = true;
    error.value = null;
    revokePreviousBlob();
    videoSrc.value = null;

    try {
      const res = await fetch(`${API_BASE}/api/video`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });

      if (!res.ok) {
        // Try to parse error JSON, fall back to status text
        const text = await res.text();
        let msg: string;
        try {
          msg = JSON.parse(text).error;
        } catch {
          msg = `Server error ${res.status}`;
        }
        throw new Error(msg);
      }

      // POST now returns video bytes directly — create a blob URL
      const blob = await res.blob();
      currentBlobUrl = URL.createObjectURL(blob);
      videoSrc.value = currentBlobUrl;
    } catch (e: any) {
      error.value = e.message || "Server is unavailable";
    } finally {
      loading.value = false;
    }
  }

  onUnmounted(revokePreviousBlob);

  return { loading, error, videoSrc, fetchVideo };
}
