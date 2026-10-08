'use client';

import { useRef, useState } from 'react';
import { saveVenuePage } from './actions';
import { DEFAULT_PHOTOS_MESSAGE, type VenuePageSettings } from '@/lib/venue-page';
import styles from './seating.module.css';

/**
 * Settings for the venue QR page (/seating): the room layout picture behind the
 * "Seating chart" tab, and the shared-photos link + message on the "Photos" tab.
 */
export default function VenuePagePanel({ initial }: { initial: VenuePageSettings }) {
  const [saved, setSaved] = useState<VenuePageSettings>(initial);
  const [photosUrl, setPhotosUrl] = useState(initial.photosUrl);
  const [photosMessage, setPhotosMessage] = useState(initial.photosMessage);
  const [busy, setBusy] = useState<null | 'upload' | 'remove' | 'save'>(null);
  const [status, setStatus] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const persist = async (next: VenuePageSettings, okText: string) => {
    const res = await saveVenuePage(next);
    if (res?.error) { setStatus({ kind: 'error', text: res.error }); return false; }
    setSaved(next);
    setStatus({ kind: 'ok', text: okText });
    return true;
  };

  const handleUpload = async (file: File) => {
    setBusy('upload'); setStatus(null);
    try {
      const body = new FormData();
      body.append('file', file);
      const res = await fetch('/api/upload-photo', { method: 'POST', body });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.url) { setStatus({ kind: 'error', text: json.error || 'Upload failed. Try again.' }); return; }
      await persist({ ...saved, layoutUrl: json.url }, 'Room layout saved.');
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleRemove = async () => {
    if (!confirm('Remove the room layout picture? The "Seating chart" tab will be hidden until you add another.')) return;
    setBusy('remove'); setStatus(null);
    await persist({ ...saved, layoutUrl: '' }, 'Room layout removed.');
    setBusy(null);
  };

  const handleSavePhotos = async () => {
    setBusy('save'); setStatus(null);
    await persist({ ...saved, photosUrl: photosUrl.trim(), photosMessage: photosMessage.trim() }, 'Photo link saved.');
    setBusy(null);
  };

  const photosDirty = photosUrl.trim() !== saved.photosUrl || photosMessage.trim() !== saved.photosMessage;

  return (
    <div className={styles.managePanel}>
      <div className={styles.venueHead}>
        <p className={styles.venueIntro}>What guests see after scanning the venue QR code.</p>
        <a href="/seating" target="_blank" rel="noopener noreferrer" className={styles.smallBtnGhost}>Open venue page ↗</a>
      </div>

      <div className={styles.venueGrid}>
        {/* Room layout */}
        <section className={styles.venueBlock}>
          <h3 className={styles.venueTitle}>Room layout</h3>
          <p className={styles.venueHint}>Shown on the “Seating chart” tab. JPG, PNG or WebP, up to 5 MB.</p>
          {saved.layoutUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={saved.layoutUrl} alt="Room layout" className={styles.venueThumb} />
          ) : (
            <p className={styles.venueEmpty}>No picture yet. The tab stays hidden until you add one.</p>
          )}
          <div className={styles.venueActions}>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={e => { const f = e.target.files?.[0]; if (f) handleUpload(f); }}
            />
            <button type="button" className={styles.smallBtn} disabled={!!busy} onClick={() => fileRef.current?.click()}>
              {busy === 'upload' ? 'Uploading…' : saved.layoutUrl ? 'Replace picture' : 'Upload picture'}
            </button>
            {saved.layoutUrl && (
              <button type="button" className={styles.smallBtnGhost} disabled={!!busy} onClick={handleRemove}>
                {busy === 'remove' ? 'Removing…' : 'Remove'}
              </button>
            )}
          </div>
        </section>

        {/* Shared photos */}
        <section className={styles.venueBlock}>
          <h3 className={styles.venueTitle}>Photo sharing</h3>
          <p className={styles.venueHint}>
            Shown at the top of the “Photos” tab, above your gallery. Leave the link empty to show the gallery only.
          </p>
          <label className={styles.venueLabel}>
            Link to your shared album
            <input
              className={styles.input}
              type="url"
              inputMode="url"
              placeholder="https://…"
              value={photosUrl}
              onChange={e => { setPhotosUrl(e.target.value); setStatus(null); }}
            />
          </label>
          <label className={styles.venueLabel}>
            Message
            <textarea
              className={styles.venueTextarea}
              rows={2}
              maxLength={300}
              placeholder={DEFAULT_PHOTOS_MESSAGE}
              value={photosMessage}
              onChange={e => { setPhotosMessage(e.target.value); setStatus(null); }}
            />
          </label>
          <div className={styles.venueActions}>
            <button type="button" className={styles.smallBtn} disabled={!!busy || !photosDirty} onClick={handleSavePhotos}>
              {busy === 'save' ? 'Saving…' : 'Save'}
            </button>
          </div>
        </section>
      </div>

      {status && (
        <p className={status.kind === 'ok' ? styles.venueOk : styles.venueError} role="status">{status.text}</p>
      )}
    </div>
  );
}
