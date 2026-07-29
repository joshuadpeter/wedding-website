/**
 * Helpers for reading JSON-backed `wedding_info` sections. The `content` column
 * stores a JSON blob for richer sections; these parse it and fall back to typed
 * defaults on missing/invalid data, replacing the try/catch-merge pattern that
 * was repeated across the read paths.
 */

/** Merge a section's stored JSON over its defaults; returns defaults on any error. */
export function parseJsonSection<T extends object>(content: string | undefined | null, defaults: T): T {
  if (!content) return defaults;
  try {
    return { ...defaults, ...JSON.parse(content) };
  } catch {
    return defaults;
  }
}
