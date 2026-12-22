const KEY = 'science-play-lab-progress-v1';
export function readProgress(storage) {
  try {
    const value = JSON.parse(storage.getItem(KEY) || '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch { return {}; }
}
export function saveProgress(storage, progress) {
  try { storage.setItem(KEY, JSON.stringify(progress)); return true; } catch { return false; }
}
export function clearProgress(storage) {
  try { storage.removeItem(KEY); return true; } catch { return false; }
}
export function deviceStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}
