/**
 * Trigger a file download in the browser.
 *
 * The blob → object URL → anchor → revoke dance was repeated in several places;
 * forgetting the revoke leaks the blob for the life of the page, which is easy
 * to miss in a review.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;

  // Appended to the DOM because some browsers (Firefox) ignore a click on a
  // detached anchor, and revoked on a delay because revoking immediately can
  // cancel a download that hasn't started yet — both learned the hard way in
  // the invite/ZIP/PDF exports this replaces.
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Convenience wrapper for text payloads (CSV, ICS, …). */
export function downloadTextFile(
  content: string,
  filename: string,
  mime = 'text/csv;charset=utf-8;',
): void {
  downloadBlob(new Blob([content], { type: mime }), filename);
}
