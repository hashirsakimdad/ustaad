/**
 * In-memory browser audio cache using Blob URLs with deduplicated in-flight requests.
 * Never auto-plays sound and never stores failed background prefetches.
 */

const blobUrlCache = new Map<string, string>();
const inFlightRequests = new Map<string, Promise<string>>();

function getCacheKey(kind: 'sample' | 'tts', value: string): string {
  return `${kind}:${value.trim()}`;
}

export function getCachedAudioUrl(kind: 'sample' | 'tts', value: string): string | null {
  if (!value.trim()) return null;
  return blobUrlCache.get(getCacheKey(kind, value)) ?? null;
}

export function isAudioLoading(kind: 'sample' | 'tts', value: string): boolean {
  if (!value.trim()) return false;
  return inFlightRequests.has(getCacheKey(kind, value));
}

/**
 * Fetches (or reuses the existing in-flight request / cached blob URL for)
 * either a stored sample WAV URL or a live /api/tts Urdu step text.
 * Never sends a second request for the same step text while one is running.
 */
export function loadStepAudio(kind: 'sample' | 'tts', value: string): Promise<string> {
  const cleaned = value.trim();
  if (!cleaned) {
    return Promise.reject(new Error('آواز کے لیے متن نہیں ملا۔'));
  }

  const key = getCacheKey(kind, cleaned);
  const existingUrl = blobUrlCache.get(key);
  if (existingUrl) {
    return Promise.resolve(existingUrl);
  }

  const existingPromise = inFlightRequests.get(key);
  if (existingPromise) {
    return existingPromise;
  }

  const promise = (async () => {
    try {
      let response: Response;
      if (kind === 'sample') {
        response = await fetch(cleaned, { cache: 'force-cache' });
      } else {
        response = await fetch('/api/tts', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'audio/wav, application/json',
          },
          body: JSON.stringify({ text: cleaned }),
        });
      }

      if (!response.ok) {
        let errorMsg = 'آواز ابھی دستیاب نہیں ہے، اوپر لکھا ہوا قدم پڑھ لیں۔';
        try {
          const errData = (await response.json()) as { error?: string };
          if (errData?.error) errorMsg = errData.error;
        } catch {
          // keep default Urdu message
        }
        throw new Error(errorMsg);
      }

      const contentType = response.headers.get('content-type') || '';
      let blob: Blob;
      if (contentType.includes('audio/')) {
        blob = await response.blob();
      } else {
        const data = (await response.json()) as { audioBase64?: string; mimeType?: string };
        if (!data.audioBase64) {
          throw new Error('آواز ابھی دستیاب نہیں ہے، اوپر لکھا ہوا قدم پڑھ لیں۔');
        }
        const binary = atob(data.audioBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
      }

      const blobUrl = URL.createObjectURL(blob);
      blobUrlCache.set(key, blobUrl);
      return blobUrl;
    } finally {
      inFlightRequests.delete(key);
    }
  })();

  inFlightRequests.set(key, promise);
  return promise;
}

/**
 * Silently prepares audio in the background. Errors are swallowed so the UI
 * stays quiet until the user actually presses the voice button.
 */
export function prefetchStepAudio(kind: 'sample' | 'tts', value: string | null | undefined): void {
  if (!value || !value.trim()) return;
  loadStepAudio(kind, value).catch(() => {
    // Stay silent on background prefetch failure or quota limit
  });
}

/**
 * Releases all in-memory Blob URLs when a new photo session starts.
 */
export function clearAudioCache(): void {
  for (const url of blobUrlCache.values()) {
    URL.revokeObjectURL(url);
  }
  blobUrlCache.clear();
  inFlightRequests.clear();
}
