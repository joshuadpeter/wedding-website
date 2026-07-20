'use client';

import { useActionState, useEffect, useState, useRef } from 'react';
import { saveHomepageSettings, saveRsvpSettings, saveInviteTemplateSettings, type SettingsActionState } from './actions';
import styles from './settings.module.css';

interface ScheduleEvent {
  time: string;
  title: string;
  description: string;
  icon: string;
  ceremonyOnly: boolean;
}

interface SettingsData {
  partner1Name: string;
  partner2Name: string;
  weddingDate: string;
  ceremonyTime: string;
  guestArrivalTime: string;
  ceremonyDescription: string;
  cocktailTime: string;
  cocktailDescription: string;
  receptionTime: string;
  receptionDescription: string;
  storyTitle: string;
  storyContent: string;
  scheduleEvents: ScheduleEvent[];
  venueName: string;
  venueAddress: string;
  venueMapUrl: string;
  venueMapEmbed: string;
  storyPhotoUrl: string;
  rsvpExpiredMessage: string;
  galleryPhotos: { url: string; caption: string }[];
  // Gifting
  giftingVisible: boolean;
  giftingShowOnDecline: boolean;
  giftingHeading: string;
  giftingMessage: string;
  giftingPaymentLink: string;
  // RSVP Content
  rsvpGreeting: string;
  rsvpAcceptLabel: string;
  rsvpDeclineLabel: string;
  rsvpMessagePlaceholder: string;
  rsvpThankYouTitle: string;
  rsvpThankYouBody: string;
  rsvpSubmitLabel: string;
  rsvpDeclineTitle: string;
  rsvpDeclineBody: string;
  rsvpAttendingQuestion: string;
  rsvpPartyTitle: string;
  rsvpPartyHint: string;
  rsvpSoloMessage: string;
  rsvpBackgroundUrl: string;
  // Invite Template
  invitePage1ImageUrl: string;
  invitePage2ImageUrl: string;
  inviteGuestNameX: number;
  inviteGuestNameY: number;
  inviteGuestNameFontSize: number;
  inviteGuestNameColor: string;
  inviteQrX: number;
  inviteQrY: number;
  inviteQrSize: number;
  inviteMemberListX: number;
  inviteMemberListY: number;
  inviteRsvpByX: number;
  inviteRsvpByY: number;
  inviteRsvpByFontSize: number;
  inviteRsvpByColor: string;
}

type SettingsView = 'homepage' | 'rsvp' | 'invite';

const NAV_ITEMS: { id: SettingsView; icon: string; label: string }[] = [
  { id: 'homepage', icon: '🏠', label: 'Homepage' },
  { id: 'rsvp', icon: '📋', label: 'RSVP Page' },
  { id: 'invite', icon: '🎨', label: 'Invitations' },
];

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

export default function SettingsForm({ initialData }: { initialData: SettingsData }) {
  const [activeView, setActiveView] = useState<SettingsView>('homepage');

  // ── Per-view action states ──
  const [hpState, hpAction, hpPending] = useActionState(saveHomepageSettings, null);
  const [rsvpState, rsvpAction, rsvpPending] = useActionState(saveRsvpSettings, null);
  const [invState, invAction, invPending] = useActionState(saveInviteTemplateSettings, null);

  // ── Success flash per view ──
  const [hpSuccess, setHpSuccess] = useState(false);
  const [rsvpSuccess, setRsvpSuccess] = useState(false);
  const [invSuccess, setInvSuccess] = useState(false);

  useEffect(() => { if (hpState?.success) { setHpSuccess(true); const t = setTimeout(() => setHpSuccess(false), 3000); return () => clearTimeout(t); } }, [hpState]);
  useEffect(() => { if (rsvpState?.success) { setRsvpSuccess(true); const t = setTimeout(() => setRsvpSuccess(false), 3000); return () => clearTimeout(t); } }, [rsvpState]);
  useEffect(() => { if (invState?.success) { setInvSuccess(true); const t = setTimeout(() => setInvSuccess(false), 3000); return () => clearTimeout(t); } }, [invState]);

  // ── Homepage: shared state ──
  const [photoPreview, setPhotoPreview] = useState<string | null>(initialData.storyPhotoUrl || null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoUrl, setPhotoUrl] = useState(initialData.storyPhotoUrl || '');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [scheduleEvents, setScheduleEvents] = useState<ScheduleEvent[]>(initialData.scheduleEvents);
  const [giftingVisible, setGiftingVisible] = useState(initialData.giftingVisible);
  const [giftingShowOnDecline, setGiftingShowOnDecline] = useState(initialData.giftingShowOnDecline);

  // ── Gallery: shared state ──
  const [galleryPhotos, setGalleryPhotos] = useState<{ url: string; caption: string }[]>(initialData.galleryPhotos || []);
  const [galleryUploading, setGalleryUploading] = useState(false);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  // ── Invite: shared state ──
  const [invitePage1Url, setInvitePage1Url] = useState(initialData.invitePage1ImageUrl || '');
  const [invitePage1Preview, setInvitePage1Preview] = useState<string | null>(initialData.invitePage1ImageUrl || null);
  const [invitePage1Uploading, setInvitePage1Uploading] = useState(false);
  const page1InputRef = useRef<HTMLInputElement>(null);
  const [invitePage2Url, setInvitePage2Url] = useState(initialData.invitePage2ImageUrl || '');
  const [invitePage2Preview, setInvitePage2Preview] = useState<string | null>(initialData.invitePage2ImageUrl || null);
  const [invitePage2Uploading, setInvitePage2Uploading] = useState(false);
  const page2InputRef = useRef<HTMLInputElement>(null);

  // ── RSVP Background: shared state ──
  const [rsvpBgUrl, setRsvpBgUrl] = useState(initialData.rsvpBackgroundUrl || '');
  const [rsvpBgPreview, setRsvpBgPreview] = useState<string | null>(initialData.rsvpBackgroundUrl || null);
  const [rsvpBgUploading, setRsvpBgUploading] = useState(false);
  const rsvpBgInputRef = useRef<HTMLInputElement>(null);

  // ── Image upload helpers ──
  const uploadImage = async (file: File): Promise<string | null> => {
    const data = new FormData();
    data.append('file', file);
    const res = await fetch('/api/upload-photo', { method: 'POST', body: data });
    const result = await res.json();
    return result.url || null;
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setPhotoPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
    setPhotoUploading(true);
    try {
      const uploadData = new FormData();
      uploadData.append('file', file);
      const res = await fetch('/api/upload-photo', { method: 'POST', body: uploadData });
      const result = await res.json();
      if (result.url) setPhotoUrl(result.url);
      else alert('Upload failed: ' + (result.error || 'Unknown error'));
    } catch { alert('Upload failed. Please try again.'); }
    finally { setPhotoUploading(false); }
  };
  const handleRemovePhoto = () => { setPhotoPreview(null); setPhotoUrl(''); if (fileInputRef.current) fileInputRef.current.value = ''; };

  const handlePage1Change = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => setInvitePage1Preview(ev.target?.result as string);
    reader.readAsDataURL(file);
    setInvitePage1Uploading(true);
    try { const url = await uploadImage(file); if (url) setInvitePage1Url(url); else alert('Upload failed.'); }
    finally { setInvitePage1Uploading(false); }
  };
  const handleRemovePage1 = () => { setInvitePage1Preview(null); setInvitePage1Url(''); if (page1InputRef.current) page1InputRef.current.value = ''; };

  const handlePage2Change = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => setInvitePage2Preview(ev.target?.result as string);
    reader.readAsDataURL(file);
    setInvitePage2Uploading(true);
    try { const url = await uploadImage(file); if (url) setInvitePage2Url(url); else alert('Upload failed.'); }
    finally { setInvitePage2Uploading(false); }
  };
  const handleRemovePage2 = () => { setInvitePage2Preview(null); setInvitePage2Url(''); if (page2InputRef.current) page2InputRef.current.value = ''; };

  const handleRsvpBgChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => setRsvpBgPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
    setRsvpBgUploading(true);
    try { const url = await uploadImage(file); if (url) setRsvpBgUrl(url); else alert('Upload failed.'); }
    finally { setRsvpBgUploading(false); }
  };
  const handleRemoveRsvpBg = () => { setRsvpBgPreview(null); setRsvpBgUrl(''); if (rsvpBgInputRef.current) rsvpBgInputRef.current.value = ''; };

  // ── Gallery upload handlers ──
  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setGalleryUploading(true);
    const newPhotos = [...galleryPhotos];
    for (let i = 0; i < files.length; i++) {
      try {
        const url = await uploadImage(files[i]);
        if (url) newPhotos.push({ url, caption: '' });
      } catch { /* skip failed uploads */ }
    }
    setGalleryPhotos(newPhotos);
    setGalleryUploading(false);
    if (galleryInputRef.current) galleryInputRef.current.value = '';
  };
  const handleGalleryRemove = (index: number) => {
    setGalleryPhotos(prev => prev.filter((_, i) => i !== index));
  };
  const handleGalleryCaptionChange = (index: number, caption: string) => {
    setGalleryPhotos(prev => prev.map((p, i) => i === index ? { ...p, caption } : p));
  };

  // ── Shared Save Bar component ──
  const SaveBar = ({ state, showSuccess, isPending, label }: { state: SettingsActionState; showSuccess: boolean; isPending: boolean; label: string }) => (
    <div className={styles.actions}>
      {state?.error && <span className={styles.errorMessage}>✗ {state.error}</span>}
      {showSuccess && <span className={styles.successMessage}>✓ Settings saved successfully</span>}
      <button type="submit" className={styles.saveButton} disabled={isPending}>
        {isPending ? 'Saving...' : label}
      </button>
    </div>
  );

  return (
    <div className={styles.settingsLayout}>
      {/* ━━ Sidebar ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <nav className={styles.sidebar}>
        {NAV_ITEMS.map(item => (
          <button
            key={item.id}
            type="button"
            className={activeView === item.id ? styles.sidebarLinkActive : styles.sidebarLink}
            onClick={() => setActiveView(item.id)}
          >
            <span className={styles.sidebarIcon}>{item.icon}</span>
            {item.label}
          </button>
        ))}
      </nav>

      {/* ━━ Content Area ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <div>
        {/* ──────────────────────── HOMEPAGE ──────────────────────── */}
        {activeView === 'homepage' && (
          <form action={hpAction} className={styles.form}>

            {/* Couple Info */}
            <div className={styles.sectionGroup}>
              <h2 className={styles.sectionTitle}>Couple Information</h2>
              <p className={styles.sectionHint}>Names displayed in the hero section, footer, and page title.</p>
              <div className={styles.formRow}>
                <div className={styles.inputGroup}>
                  <label htmlFor="partner1Name">Partner 1 Name</label>
                  <input type="text" id="partner1Name" name="partner1Name" defaultValue={initialData.partner1Name} placeholder="Joshua" required />
                </div>
                <div className={styles.inputGroup}>
                  <label htmlFor="partner2Name">Partner 2 Name</label>
                  <input type="text" id="partner2Name" name="partner2Name" defaultValue={initialData.partner2Name} placeholder="Sasha" required />
                </div>
              </div>
            </div>

            {/* Wedding Date */}
            <div className={styles.sectionGroup}>
              <h2 className={styles.sectionTitle}>Wedding Date</h2>
              <p className={styles.sectionHint}>Shown in the hero, countdown timer, and footer.</p>
              <div className={styles.inputGroup}>
                <label htmlFor="weddingDate">Date (e.g. October 10, 2026)</label>
                <input type="text" id="weddingDate" name="weddingDate" defaultValue={initialData.weddingDate} placeholder="October 10, 2026" required />
              </div>
            </div>

            {/* Event Details */}
            <div className={styles.sectionGroup}>
              <h2 className={styles.sectionTitle}>Event Details</h2>
              <p className={styles.sectionHint}>Times and descriptions for each event card on the homepage.</p>

              <h3 className={styles.subsectionTitle}>💒 Ceremony</h3>
              <div className={styles.formRow}>
                <div className={styles.inputGroup}>
                  <label htmlFor="ceremonyTime">Ceremony Start Time</label>
                  <input type="text" id="ceremonyTime" name="ceremonyTime" defaultValue={initialData.ceremonyTime} placeholder="4:00 PM" required />
                </div>
                <div className={styles.inputGroup}>
                  <label htmlFor="guestArrivalTime">Guest Arrival Time</label>
                  <input type="text" id="guestArrivalTime" name="guestArrivalTime" defaultValue={initialData.guestArrivalTime} placeholder="3:30 PM" />
                  <span className={styles.sectionHint}>Shown on invites for ceremony guests. Defaults to ceremony time if blank.</span>
                </div>
              </div>
              <div className={styles.inputGroup}>
                <label htmlFor="ceremonyDescription">Description</label>
                <input type="text" id="ceremonyDescription" name="ceremonyDescription" defaultValue={initialData.ceremonyDescription} placeholder="Join us for an intimate ceremony..." required />
              </div>

              <h3 className={styles.subsectionTitle}>🥂 Cocktail Hour</h3>
              <div className={styles.formRow}>
                <div className={styles.inputGroup}>
                  <label htmlFor="cocktailTime">Time</label>
                  <input type="text" id="cocktailTime" name="cocktailTime" defaultValue={initialData.cocktailTime} placeholder="5:00 PM" required />
                </div>
                <div className={styles.inputGroup}>
                  <label htmlFor="cocktailDescription">Description</label>
                  <input type="text" id="cocktailDescription" name="cocktailDescription" defaultValue={initialData.cocktailDescription} placeholder="Enjoy drinks and hors d'oeuvres..." required />
                </div>
              </div>

              <h3 className={styles.subsectionTitle}>🎉 Reception</h3>
              <div className={styles.formRow}>
                <div className={styles.inputGroup}>
                  <label htmlFor="receptionTime">Time</label>
                  <input type="text" id="receptionTime" name="receptionTime" defaultValue={initialData.receptionTime} placeholder="6:30 PM" required />
                </div>
                <div className={styles.inputGroup}>
                  <label htmlFor="receptionDescription">Description</label>
                  <input type="text" id="receptionDescription" name="receptionDescription" defaultValue={initialData.receptionDescription} placeholder="Dinner, toasts, cake, and dancing..." required />
                </div>
              </div>
            </div>

            {/* Our Story */}
            <div className={styles.sectionGroup}>
              <h2 className={styles.sectionTitle}>Our Story</h2>
              <p className={styles.sectionHint}>Photo and text for the story section on the homepage.</p>
              <div className={styles.inputGroup}>
                <label>Story Photo</label>
                <div className={styles.photoUploadArea}>
                  {photoPreview ? (
                    <div className={styles.photoPreviewContainer}>
                      <img src={photoPreview} alt="Story preview" className={styles.photoPreview} />
                      <button type="button" className={styles.removePhotoBtn} onClick={handleRemovePhoto} aria-label="Remove photo">✕</button>
                    </div>
                  ) : (
                    <div className={styles.photoDropzone} onClick={() => fileInputRef.current?.click()}>
                      <span className={styles.photoDropzoneIcon}>📷</span>
                      <span>Click to upload a photo</span>
                      <span className={styles.photoDropzoneHint}>JPG, PNG, or WebP — max 5MB</span>
                    </div>
                  )}
                  <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoChange} className={styles.hiddenFileInput} />
                  {photoUploading && <p className={styles.uploadingText}>Uploading…</p>}
                </div>
                <input type="hidden" name="storyPhotoUrl" value={photoUrl} />
              </div>
              <div className={styles.inputGroup}>
                <label htmlFor="storyTitle">Section Title</label>
                <input type="text" id="storyTitle" name="storyTitle" defaultValue={initialData.storyTitle} required />
              </div>
              <div className={styles.inputGroup}>
                <label htmlFor="storyContent">Story Text</label>
                <textarea id="storyContent" name="storyContent" defaultValue={initialData.storyContent} rows={8} required />
              </div>
            </div>

            {/* Schedule / Timeline */}
            <div className={styles.sectionGroup}>
              <h2 className={styles.sectionTitle}>Schedule / Timeline</h2>
              <p className={styles.sectionHint}>Events shown in the timeline on the homepage. Ceremony-only events are hidden for reception-only guests.</p>

              {scheduleEvents.map((event, idx) => (
                <div key={idx} className={styles.scheduleEventCard}>
                  <div className={styles.scheduleEventHeader}>
                    <span className={styles.scheduleEventNumber}>Event {idx + 1}</span>
                    <div className={styles.scheduleEventActions}>
                      {idx > 0 && (
                        <button type="button" className={styles.scheduleBtn} aria-label="Move up" onClick={() => {
                          const updated = [...scheduleEvents];
                          [updated[idx - 1], updated[idx]] = [updated[idx], updated[idx - 1]];
                          setScheduleEvents(updated);
                        }}>↑</button>
                      )}
                      {idx < scheduleEvents.length - 1 && (
                        <button type="button" className={styles.scheduleBtn} aria-label="Move down" onClick={() => {
                          const updated = [...scheduleEvents];
                          [updated[idx], updated[idx + 1]] = [updated[idx + 1], updated[idx]];
                          setScheduleEvents(updated);
                        }}>↓</button>
                      )}
                      <button type="button" className={`${styles.scheduleBtn} ${styles.scheduleBtnDanger}`} aria-label="Remove event" onClick={() => {
                        setScheduleEvents(scheduleEvents.filter((_, i) => i !== idx));
                      }}>✕</button>
                    </div>
                  </div>
                  <div className={styles.formRow}>
                    <div className={styles.inputGroup}>
                      <label>Time</label>
                      <input type="text" value={event.time} placeholder="4:00 PM" onChange={e => {
                        const updated = [...scheduleEvents];
                        updated[idx] = { ...updated[idx], time: e.target.value };
                        setScheduleEvents(updated);
                      }} />
                    </div>
                    <div className={styles.inputGroup}>
                      <label>Title</label>
                      <input type="text" value={event.title} placeholder="Ceremony" onChange={e => {
                        const updated = [...scheduleEvents];
                        updated[idx] = { ...updated[idx], title: e.target.value };
                        setScheduleEvents(updated);
                      }} />
                    </div>
                  </div>
                  <div className={styles.formRow}>
                    <div className={styles.inputGroup}>
                      <label>Description</label>
                      <input type="text" value={event.description} placeholder="A brief description..." onChange={e => {
                        const updated = [...scheduleEvents];
                        updated[idx] = { ...updated[idx], description: e.target.value };
                        setScheduleEvents(updated);
                      }} />
                    </div>
                    <div className={styles.inputGroup}>
                      <label>Icon (emoji)</label>
                      <input type="text" value={event.icon} placeholder="💒" style={{ width: '80px' }} onChange={e => {
                        const updated = [...scheduleEvents];
                        updated[idx] = { ...updated[idx], icon: e.target.value };
                        setScheduleEvents(updated);
                      }} />
                    </div>
                  </div>
                  <div className={styles.inputGroup}>
                    <label className={styles.checkboxLabel}>
                      <input type="checkbox" checked={event.ceremonyOnly} onChange={e => {
                        const updated = [...scheduleEvents];
                        updated[idx] = { ...updated[idx], ceremonyOnly: e.target.checked };
                        setScheduleEvents(updated);
                      }} />
                      Ceremony guests only
                    </label>
                  </div>
                </div>
              ))}

              <button type="button" className={styles.addEventBtn} onClick={() => {
                setScheduleEvents([...scheduleEvents, { time: '', title: '', description: '', icon: '🎉', ceremonyOnly: false }]);
              }}>
                + Add Event
              </button>
              <input type="hidden" name="scheduleEvents" value={JSON.stringify(scheduleEvents)} />
            </div>

            {/* Venue */}
            <div className={styles.sectionGroup}>
              <h2 className={styles.sectionTitle}>Venue Location</h2>
              <div className={styles.formRow}>
                <div className={styles.inputGroup}>
                  <label htmlFor="venueName">Venue Name</label>
                  <input type="text" id="venueName" name="venueName" defaultValue={initialData.venueName} required />
                </div>
                <div className={styles.inputGroup}>
                  <label htmlFor="venueAddress">Address Details</label>
                  <textarea id="venueAddress" name="venueAddress" defaultValue={initialData.venueAddress} rows={3}
                    placeholder={"123 Beautiful Venue Lane\nCity, State 00000"} required />
                </div>
              </div>
              <div className={styles.inputGroup}>
                <label htmlFor="venueMapUrl">Google Maps URL</label>
                <input type="url" id="venueMapUrl" name="venueMapUrl" defaultValue={initialData.venueMapUrl} placeholder="https://maps.google.com/..." />
                <span className={styles.sectionHint}>Paste a Google Maps link for the &quot;Get Directions&quot; button.</span>
              </div>
              <div className={styles.inputGroup}>
                <label htmlFor="venueMapEmbed">Google Maps Embed URL</label>
                <textarea id="venueMapEmbed" name="venueMapEmbed" defaultValue={initialData.venueMapEmbed} rows={3}
                  placeholder="https://www.google.com/maps/embed?pb=..." />
                <span className={styles.sectionHint}>Paste the <code>src</code> URL from a Google Maps embed iframe. Go to Google Maps → Share → Embed a map → copy the URL from the <code>src=&quot;...&quot;</code> attribute.</span>
              </div>
            </div>
            {/* Photo Gallery */}
            <div className={styles.sectionGroup}>
              <h2 className={styles.sectionTitle}>Photo Gallery</h2>
              <p className={styles.sectionHint}>Upload photos to display in a masonry gallery on the landing page. Click any photo in the gallery to view it in a lightbox.</p>

              <div className={styles.galleryManager}>
                {galleryPhotos.map((photo, index) => (
                  <div key={index} className={styles.galleryManagerItem}>
                    <div className={styles.galleryManagerPreview}>
                      <img src={photo.url} alt={photo.caption || `Photo ${index + 1}`} />
                      <button
                        type="button"
                        className={styles.removePhotoBtn}
                        onClick={() => handleGalleryRemove(index)}
                        aria-label={`Remove photo ${index + 1}`}
                      >✕</button>
                    </div>
                    <input
                      type="text"
                      placeholder="Caption (optional)"
                      value={photo.caption}
                      onChange={e => handleGalleryCaptionChange(index, e.target.value)}
                      className={styles.galleryCaptionInput}
                    />
                  </div>
                ))}

                <div
                  className={styles.galleryAddBtn}
                  onClick={() => galleryInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => { if (e.key === 'Enter') galleryInputRef.current?.click(); }}
                >
                  <span className={styles.galleryAddIcon}>+</span>
                  <span>Add Photos</span>
                </div>
              </div>

              <input ref={galleryInputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={handleGalleryUpload} className={styles.hiddenFileInput} />
              {galleryUploading && <p className={styles.uploadingText}>Uploading…</p>}
              <input type="hidden" name="galleryPhotos" value={JSON.stringify(galleryPhotos)} />
            </div>

            {/* Gifting & Registry */}
            <div className={styles.sectionGroup}>
              <h2 className={styles.sectionTitle}>Gifting &amp; Registry</h2>
              <p className={styles.sectionHint}>
                🔒 Token-gated: only visible to guests arriving via their personalised link. Not shown to the public.
              </p>
              <div className={styles.inputGroup}>
                <label className={styles.checkboxLabel}>
                  <input type="checkbox" name="giftingVisible" checked={giftingVisible} onChange={e => setGiftingVisible(e.target.checked)} />
                  Show this section on the homepage &amp; RSVP confirmation
                </label>
              </div>
              <div className={styles.inputGroup}>
                <label className={styles.checkboxLabel}>
                  <input type="checkbox" name="giftingShowOnDecline" checked={giftingShowOnDecline} onChange={e => setGiftingShowOnDecline(e.target.checked)} />
                  Also show gifting info on the decline confirmation screen
                </label>
                <span className={styles.sectionHint}>Guests who decline can still see your gifting details (e.g. a charity donation in lieu).</span>
              </div>
              <div className={styles.inputGroup}>
                <label htmlFor="giftingHeading">Section Heading</label>
                <input type="text" id="giftingHeading" name="giftingHeading" defaultValue={initialData.giftingHeading} placeholder="Gifts & Registry" />
              </div>
              <div className={styles.inputGroup}>
                <label htmlFor="giftingMessage">Message / Payment Details</label>
                <textarea id="giftingMessage" name="giftingMessage" defaultValue={initialData.giftingMessage} rows={5}
                  placeholder={"Your presence is our greatest gift. However, if you wish to contribute to our honeymoon fund:\n\nBank: XYZ Bank\nAccount: 123-456-789\nRef: Your Name"} />
                <span className={styles.sectionHint}>Supports multiple lines. Bank details, payment app handle, or registry note.</span>
              </div>
              <div className={styles.inputGroup}>
                <label htmlFor="giftingPaymentLink">Payment Link (Optional)</label>
                <input type="url" id="giftingPaymentLink" name="giftingPaymentLink" defaultValue={initialData.giftingPaymentLink} placeholder="https://paypal.me/..." />
                <span className={styles.sectionHint}>If provided, a &quot;Give a Gift&quot; button will appear below the message.</span>
              </div>
            </div>

            <SaveBar state={hpState} showSuccess={hpSuccess} isPending={hpPending} label="Save Homepage Settings" />
          </form>
        )}

        {/* ──────────────────────── RSVP ──────────────────────── */}
        {activeView === 'rsvp' && (
          <form action={rsvpAction} className={styles.form}>

            {/* RSVP Expiry Message */}
            <div className={styles.sectionGroup}>
              <h2 className={styles.sectionTitle}>RSVP Expiry Message</h2>
              <p className={styles.sectionHint}>Shown to guests who try to RSVP after their deadline has passed.</p>
              <div className={styles.inputGroup}>
                <label htmlFor="rsvpExpiredMessage">Expired RSVP Message</label>
                <textarea id="rsvpExpiredMessage" name="rsvpExpiredMessage" defaultValue={initialData.rsvpExpiredMessage} rows={4}
                  placeholder="We're sorry, the RSVP deadline for this invitation has passed..." required />
              </div>
            </div>

            {/* RSVP Page Content */}
            <div className={styles.sectionGroup}>
              <h2 className={styles.sectionTitle}>RSVP Page Content</h2>
              <p className={styles.sectionHint}>Customise all text on the guest RSVP form. Use <code>{'{name}'}</code> as a placeholder for the guest&apos;s first name.</p>

              <div className={styles.inputGroup}>
                <label htmlFor="rsvpGreeting">Greeting / Intro Message</label>
                <input type="text" id="rsvpGreeting" name="rsvpGreeting" defaultValue={initialData.rsvpGreeting}
                  placeholder="Hello {name}, please let us know if you can make it!" />
              </div>

              <div className={styles.formRow}>
                <div className={styles.inputGroup}>
                  <label htmlFor="rsvpAcceptLabel">&ldquo;Attending&rdquo; Option Label</label>
                  <input type="text" id="rsvpAcceptLabel" name="rsvpAcceptLabel" defaultValue={initialData.rsvpAcceptLabel} placeholder="Joyfully Accept" />
                </div>
                <div className={styles.inputGroup}>
                  <label htmlFor="rsvpDeclineLabel">&ldquo;Decline&rdquo; Option Label</label>
                  <input type="text" id="rsvpDeclineLabel" name="rsvpDeclineLabel" defaultValue={initialData.rsvpDeclineLabel} placeholder="Regretfully Decline" />
                </div>
              </div>

              <div className={styles.inputGroup}>
                <label htmlFor="rsvpMessagePlaceholder">Message Field Placeholder</label>
                <input type="text" id="rsvpMessagePlaceholder" name="rsvpMessagePlaceholder" defaultValue={initialData.rsvpMessagePlaceholder}
                  placeholder="Leave a note or song request..." />
              </div>

              <h3 className={styles.subsectionTitle}>Attendance &amp; Party Members</h3>

              <div className={styles.inputGroup}>
                <label htmlFor="rsvpAttendingQuestion">Attendance Question</label>
                <input type="text" id="rsvpAttendingQuestion" name="rsvpAttendingQuestion" defaultValue={initialData.rsvpAttendingQuestion}
                  placeholder="Will you be attending?" />
                <p className={styles.fieldHint}>Shown to all guests as the main question heading.</p>
              </div>

              <div className={styles.inputGroup}>
                <label htmlFor="rsvpPartyTitle">Party Members Title</label>
                <input type="text" id="rsvpPartyTitle" name="rsvpPartyTitle" defaultValue={initialData.rsvpPartyTitle}
                  placeholder="Who will be joining you?" />
                <p className={styles.fieldHint}>Shown when a guest has additional party members.</p>
              </div>

              <div className={styles.inputGroup}>
                <label htmlFor="rsvpPartyHint">Party Members Hint</label>
                <input type="text" id="rsvpPartyHint" name="rsvpPartyHint" defaultValue={initialData.rsvpPartyHint}
                  placeholder="Please confirm who from your party will be attending." />
                <p className={styles.fieldHint}>Subtitle shown below the party members title.</p>
              </div>

              <div className={styles.inputGroup}>
                <label htmlFor="rsvpSoloMessage">Solo Guest Message</label>
                <textarea id="rsvpSoloMessage" name="rsvpSoloMessage" defaultValue={initialData.rsvpSoloMessage} rows={2}
                  placeholder="This invitation has been reserved exclusively for you. We look forward to celebrating with you!" />
                <p className={styles.fieldHint}>Shown when a guest has no additional party members. Leave blank to hide.</p>
              </div>

              <h3 className={styles.subsectionTitle}>Confirmation Screen (shown after RSVP is submitted)</h3>

              <div className={styles.inputGroup}>
                <label htmlFor="rsvpThankYouTitle">Confirmation Heading</label>
                <input type="text" id="rsvpThankYouTitle" name="rsvpThankYouTitle" defaultValue={initialData.rsvpThankYouTitle}
                  placeholder="Thank You, {name}!" />
              </div>
              <div className={styles.inputGroup}>
                <label htmlFor="rsvpThankYouBody">Confirmation Message</label>
                <textarea id="rsvpThankYouBody" name="rsvpThankYouBody" defaultValue={initialData.rsvpThankYouBody} rows={3}
                  placeholder="Your RSVP has been recorded. We can't wait to celebrate with you!" />
              </div>
              <div className={styles.inputGroup}>
                <label htmlFor="rsvpSubmitLabel">Submit Button Label</label>
                <input type="text" id="rsvpSubmitLabel" name="rsvpSubmitLabel" defaultValue={initialData.rsvpSubmitLabel}
                  placeholder="Submit RSVP" />
              </div>

              <h3 className={styles.subsectionTitle}>Decline Confirmation (shown when guest declines)</h3>

              <div className={styles.inputGroup}>
                <label htmlFor="rsvpDeclineTitle">Decline Heading</label>
                <input type="text" id="rsvpDeclineTitle" name="rsvpDeclineTitle" defaultValue={initialData.rsvpDeclineTitle}
                  placeholder="We'll Miss You, {name}!" />
              </div>
              <div className={styles.inputGroup}>
                <label htmlFor="rsvpDeclineBody">Decline Message</label>
                <textarea id="rsvpDeclineBody" name="rsvpDeclineBody" defaultValue={initialData.rsvpDeclineBody} rows={3}
                  placeholder="Thank you for letting us know. We're sorry you won't be able to make it and hope to celebrate with you another time." />
              </div>
            </div>

            {/* RSVP Background Image */}
            <div className={styles.sectionGroup}>
              <h2 className={styles.sectionTitle}>RSVP Page Background</h2>
              <p className={styles.sectionHint}>Upload a background image for the RSVP page. This will be displayed behind the RSVP form card. For best results, use a soft, light image (like the invite watercolour background).</p>
              <div className={styles.inputGroup}>
                <label>Background Image</label>
                <div className={styles.photoUploadArea}>
                  {rsvpBgPreview ? (
                    <div className={styles.photoPreviewContainer}>
                      <img src={rsvpBgPreview} alt="RSVP background preview" className={styles.photoPreview} />
                      <button type="button" className={styles.removePhotoBtn} onClick={handleRemoveRsvpBg} aria-label="Remove background image">✕</button>
                    </div>
                  ) : (
                    <div className={styles.photoDropzone} onClick={() => rsvpBgInputRef.current?.click()}>
                      <span className={styles.photoDropzoneIcon}>🎨</span>
                      <span>Click to upload RSVP background</span>
                      <span className={styles.photoDropzoneHint}>JPG, PNG — ideal size 1920×1080px or larger. A soft watercolour or floral pattern works best.</span>
                    </div>
                  )}
                  <input ref={rsvpBgInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleRsvpBgChange} className={styles.hiddenFileInput} />
                  {rsvpBgUploading && <p className={styles.uploadingText}>Uploading…</p>}
                </div>
                <input type="hidden" name="rsvpBackgroundUrl" value={rsvpBgUrl} />
              </div>
            </div>

            <SaveBar state={rsvpState} showSuccess={rsvpSuccess} isPending={rsvpPending} label="Save RSVP Settings" />
          </form>
        )}

        {/* ──────────────────────── INVITATIONS ──────────────────────── */}
        {activeView === 'invite' && (
          <form action={invAction} className={styles.form}>

            <div className={styles.sectionGroup}>
              <h2 className={styles.sectionTitle}>Invitation Template</h2>
              <p className={styles.sectionHint}>
                Configure the layout for generated invite images. Coordinates are percentages of the image dimensions so they stay correct if the image size changes.<br />
                <strong>Recommended image size:</strong> 1500×2100px (5×7 in at 300 dpi) for printed invites.
              </p>

              <h3 className={styles.subsectionTitle}>🖼️ Background Images</h3>

              <div className={styles.inputGroup}>
                <label>Page 1 — Front / Main</label>
                <div className={styles.photoUploadArea}>
                  {invitePage1Preview ? (
                    <div className={styles.photoPreviewContainer}>
                      <img src={invitePage1Preview} alt="Page 1 preview" className={styles.photoPreview} />
                      <button type="button" className={styles.removePhotoBtn} onClick={handleRemovePage1} aria-label="Remove page 1 image">✕</button>
                    </div>
                  ) : (
                    <div className={styles.photoDropzone} onClick={() => page1InputRef.current?.click()}>
                      <span className={styles.photoDropzoneIcon}>🖼️</span>
                      <span>Click to upload Page 1 background</span>
                      <span className={styles.photoDropzoneHint}>JPG, PNG — recommended 1500×2100px</span>
                    </div>
                  )}
                  <input ref={page1InputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePage1Change} className={styles.hiddenFileInput} />
                  {invitePage1Uploading && <p className={styles.uploadingText}>Uploading…</p>}
                </div>
                <input type="hidden" name="invitePage1ImageUrl" value={invitePage1Url} />
              </div>

              <div className={styles.inputGroup}>
                <label>Page 2 — Back / Members (optional)</label>
                <div className={styles.photoUploadArea}>
                  {invitePage2Preview ? (
                    <div className={styles.photoPreviewContainer}>
                      <img src={invitePage2Preview} alt="Page 2 preview" className={styles.photoPreview} />
                      <button type="button" className={styles.removePhotoBtn} onClick={handleRemovePage2} aria-label="Remove page 2 image">✕</button>
                    </div>
                  ) : (
                    <div className={styles.photoDropzone} onClick={() => page2InputRef.current?.click()}>
                      <span className={styles.photoDropzoneIcon}>🖼️</span>
                      <span>Click to upload Page 2 background</span>
                      <span className={styles.photoDropzoneHint}>Leave blank for digital-only invites</span>
                    </div>
                  )}
                  <input ref={page2InputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePage2Change} className={styles.hiddenFileInput} />
                  {invitePage2Uploading && <p className={styles.uploadingText}>Uploading…</p>}
                </div>
                <input type="hidden" name="invitePage2ImageUrl" value={invitePage2Url} />
              </div>

              <h3 className={styles.subsectionTitle}>Guest Name (Page 1)</h3>
              <div className={styles.formRow}>
                <div className={styles.inputGroup}><label htmlFor="inviteGuestNameX">X (%)</label>
                  <input type="number" id="inviteGuestNameX" name="inviteGuestNameX" min="0" max="100" step="0.5" defaultValue={initialData.inviteGuestNameX} /></div>
                <div className={styles.inputGroup}><label htmlFor="inviteGuestNameY">Y (%)</label>
                  <input type="number" id="inviteGuestNameY" name="inviteGuestNameY" min="0" max="100" step="0.5" defaultValue={initialData.inviteGuestNameY} /></div>
                <div className={styles.inputGroup}><label htmlFor="inviteGuestNameFontSize">Font Size (px)</label>
                  <input type="number" id="inviteGuestNameFontSize" name="inviteGuestNameFontSize" min="8" max="200" defaultValue={initialData.inviteGuestNameFontSize} /></div>
                <div className={styles.inputGroup}><label htmlFor="inviteGuestNameColor">Color</label>
                  <input type="color" id="inviteGuestNameColor" name="inviteGuestNameColor" defaultValue={initialData.inviteGuestNameColor} /></div>
              </div>

              <h3 className={styles.subsectionTitle}>QR Code (Page 1)</h3>
              <div className={styles.formRow}>
                <div className={styles.inputGroup}><label htmlFor="inviteQrX">X (%)</label>
                  <input type="number" id="inviteQrX" name="inviteQrX" min="0" max="100" step="0.5" defaultValue={initialData.inviteQrX} /></div>
                <div className={styles.inputGroup}><label htmlFor="inviteQrY">Y (%)</label>
                  <input type="number" id="inviteQrY" name="inviteQrY" min="0" max="100" step="0.5" defaultValue={initialData.inviteQrY} /></div>
                <div className={styles.inputGroup}><label htmlFor="inviteQrSize">Size (px)</label>
                  <input type="number" id="inviteQrSize" name="inviteQrSize" min="50" max="500" defaultValue={initialData.inviteQrSize} /></div>
              </div>

              <h3 className={styles.subsectionTitle}>RSVP By Date (Page 1)</h3>
              <div className={styles.formRow}>
                <div className={styles.inputGroup}><label htmlFor="inviteRsvpByX">X (%)</label>
                  <input type="number" id="inviteRsvpByX" name="inviteRsvpByX" min="0" max="100" step="0.5" defaultValue={initialData.inviteRsvpByX} /></div>
                <div className={styles.inputGroup}><label htmlFor="inviteRsvpByY">Y (%)</label>
                  <input type="number" id="inviteRsvpByY" name="inviteRsvpByY" min="0" max="100" step="0.5" defaultValue={initialData.inviteRsvpByY} /></div>
                <div className={styles.inputGroup}><label htmlFor="inviteRsvpByFontSize">Font Size (px)</label>
                  <input type="number" id="inviteRsvpByFontSize" name="inviteRsvpByFontSize" min="8" max="100" defaultValue={initialData.inviteRsvpByFontSize} /></div>
                <div className={styles.inputGroup}><label htmlFor="inviteRsvpByColor">Color</label>
                  <input type="color" id="inviteRsvpByColor" name="inviteRsvpByColor" defaultValue={initialData.inviteRsvpByColor} /></div>
              </div>

              <h3 className={styles.subsectionTitle}>Member List Start (Page 2)</h3>
              <div className={styles.formRow}>
                <div className={styles.inputGroup}><label htmlFor="inviteMemberListX">X Start (%)</label>
                  <input type="number" id="inviteMemberListX" name="inviteMemberListX" min="0" max="100" step="0.5" defaultValue={initialData.inviteMemberListX} /></div>
                <div className={styles.inputGroup}><label htmlFor="inviteMemberListY">Y Start (%)</label>
                  <input type="number" id="inviteMemberListY" name="inviteMemberListY" min="0" max="100" step="0.5" defaultValue={initialData.inviteMemberListY} /></div>
              </div>
            </div>

            <SaveBar state={invState} showSuccess={invSuccess} isPending={invPending} label="Save Invitation Settings" />
          </form>
        )}
      </div>
    </div>
  );
}
