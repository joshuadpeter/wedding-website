'use client';

import { useActionState, useEffect, useState, useRef, useCallback } from 'react';
import { saveHomepageSettings, saveRsvpSettings, saveInviteTemplateSettings, saveVendorFormSettings, type SettingsActionState } from './actions';
import InviteEditor from './InviteEditor';
import type { TextLayer } from '@/app/api/invite/shared';
import { DEFAULT_P1_LAYERS, DEFAULT_P2_LAYERS } from '@/app/api/invite/shared';
import { TIMEZONE_OPTIONS } from '@/lib/timezones';
import styles from './settings.module.css';

// Hard cap on gallery photos — keeps load times fast and stays comfortable on
// Supabase's free-tier storage/bandwidth. Adjust here if your plan allows more.
const GALLERY_MAX = 20;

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
  heroLabel: string;
  themeAccent: string;
  themeFaviconUrl: string;
  weddingDate: string;
  weddingTimezone: string;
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
  rsvpCeremonyQuestion: string;
  rsvpCeremonyHint: string;
  rsvpCeremonyYesLabel: string;
  rsvpCeremonyNoLabel: string;
  rsvpPartyTitle: string;
  rsvpPartyHint: string;
  rsvpSoloMessage: string;
  rsvpBackgroundUrl: string;
  // Invite Template
  invitePage1ImageUrl: string;
  invitePage2ImageUrl: string;
  // v2 Layer arrays
  inviteP1Layers?: TextLayer[];
  inviteP2Layers?: TextLayer[];
  // Vendor Form
  vendorForm: {
    backgroundUrl: string;

    cardBg: string;
    cardRadius: string;
    accentColor: string;
    headingFont: string;
    headingSize: string;
    bodyFont: string;
    bodySize: string;
    headingColor: string;
    bodyColor: string;
    heading: string;
    subheading: string;
    submitLabel: string;
    thankYouTitle: string;
    thankYouBody: string;
    showStaffAttending: boolean;
    showMealsNeeded: boolean;
    showDietaryRestrictions: boolean;
    showArrivalTime: boolean;
    showPhone: boolean;
    showEmail: boolean;
  };
}

type SettingsView = 'homepage' | 'rsvp' | 'invite' | 'vendor';

const NAV_ITEMS: { id: SettingsView; icon: string; label: string }[] = [
  { id: 'homepage', icon: '🏠', label: 'Homepage' },
  { id: 'rsvp', icon: '📋', label: 'RSVP Page' },
  { id: 'invite', icon: '🎨', label: 'Invitations' },
  { id: 'vendor', icon: '🏢', label: 'Vendor Form' },
];

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

// Shared save bar — module-scope so it isn't recreated on every render.
function SaveBar({ state, showSuccess, isPending, label }: { state: SettingsActionState; showSuccess: boolean; isPending: boolean; label: string }) {
  return (
    <div className={styles.actions}>
      {state?.error && <span className={styles.errorMessage}>✗ {state.error}</span>}
      {showSuccess && <span className={styles.successMessage}>✓ Settings saved successfully</span>}
      <button type="submit" className={styles.saveButton} disabled={isPending}>
        {isPending ? 'Saving...' : label}
      </button>
    </div>
  );
}

export default function SettingsForm({ initialData }: { initialData: SettingsData }) {
  const [activeView, setActiveView] = useState<SettingsView>('homepage');

  // ── Per-view action states ──
  const [hpState, hpAction, hpPending] = useActionState(saveHomepageSettings, null);
  const [rsvpState, rsvpAction, rsvpPending] = useActionState(saveRsvpSettings, null);
  const [invState, invAction, invPending] = useActionState(saveInviteTemplateSettings, null);
  const [vendorState, vendorAction, vendorPending] = useActionState(saveVendorFormSettings, null);

  // ── Success flash per view ──
  const [hpSuccess, setHpSuccess] = useState(false);
  const [rsvpSuccess, setRsvpSuccess] = useState(false);
  const [invSuccess, setInvSuccess] = useState(false);
  const [vendorSuccess, setVendorSuccess] = useState(false);

  useEffect(() => { if (hpState?.success) { setHpSuccess(true); const t = setTimeout(() => setHpSuccess(false), 3000); return () => clearTimeout(t); } }, [hpState]);
  useEffect(() => { if (rsvpState?.success) { setRsvpSuccess(true); const t = setTimeout(() => setRsvpSuccess(false), 3000); return () => clearTimeout(t); } }, [rsvpState]);
  useEffect(() => { if (invState?.success) { setInvSuccess(true); const t = setTimeout(() => setInvSuccess(false), 3000); return () => clearTimeout(t); } }, [invState]);
  useEffect(() => { if (vendorState?.success) { setVendorSuccess(true); const t = setTimeout(() => setVendorSuccess(false), 3000); return () => clearTimeout(t); } }, [vendorState]);

  // ── Homepage: shared state ──
  const [photoPreview, setPhotoPreview] = useState<string | null>(initialData.storyPhotoUrl || null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoUrl, setPhotoUrl] = useState(initialData.storyPhotoUrl || '');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Branding (accent color + favicon) ──
  const [customAccent, setCustomAccent] = useState(!!initialData.themeAccent);
  const [themeAccent, setThemeAccent] = useState(initialData.themeAccent || '#B5A372');
  const [faviconUrl, setFaviconUrl] = useState(initialData.themeFaviconUrl || '');
  const [faviconUploading, setFaviconUploading] = useState(false);
  const handleFaviconChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFaviconUploading(true);
    try {
      const url = await uploadImage(file);
      if (url) setFaviconUrl(url); else alert('Upload failed.');
    } catch { alert('Upload failed. Please try again.'); }
    finally { setFaviconUploading(false); }
  };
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

  // ── Invite Editor state (v2 layers) ──
  const [p1Layers, setP1Layers] = useState<TextLayer[]>(initialData.inviteP1Layers ?? DEFAULT_P1_LAYERS);
  const [p2Layers, setP2Layers] = useState<TextLayer[]>(initialData.inviteP2Layers ?? DEFAULT_P2_LAYERS);
  const handleEditorChange = useCallback((newP1: TextLayer[], newP2: TextLayer[]) => {
    setP1Layers(newP1);
    setP2Layers(newP2);
  }, []);

  // ── RSVP Background: shared state ──
  const [rsvpBgUrl, setRsvpBgUrl] = useState(initialData.rsvpBackgroundUrl || '');
  const [rsvpBgPreview, setRsvpBgPreview] = useState<string | null>(initialData.rsvpBackgroundUrl || null);
  const [rsvpBgUploading, setRsvpBgUploading] = useState(false);
  const rsvpBgInputRef = useRef<HTMLInputElement>(null);

  // ── Vendor Form Background: shared state ──
  const [vendorBgUrl, setVendorBgUrl] = useState(initialData.vendorForm.backgroundUrl || '');
  const [vendorBgPreview, setVendorBgPreview] = useState<string | null>(initialData.vendorForm.backgroundUrl || null);
  const [vendorBgUploading, setVendorBgUploading] = useState(false);
  const vendorBgInputRef = useRef<HTMLInputElement>(null);

  const [vendorAccentColor, setVendorAccentColor] = useState(initialData.vendorForm.accentColor || '#d4af37');
  const [vendorHeadingColor, setVendorHeadingColor] = useState(initialData.vendorForm.headingColor || '#1a1a2e');
  const [vendorBodyColor, setVendorBodyColor] = useState(initialData.vendorForm.bodyColor || '#333');
  const [vendorHeadingFont, setVendorHeadingFont] = useState(initialData.vendorForm.headingFont || 'Playfair Display');
  const [vendorHeadingSize, setVendorHeadingSize] = useState(initialData.vendorForm.headingSize || '1.75');
  const [vendorBodyFont, setVendorBodyFont] = useState(initialData.vendorForm.bodyFont || 'Inter');
  const [vendorBodySize, setVendorBodySize] = useState(initialData.vendorForm.bodySize || '0.9375');
  const [vendorCardBg, setVendorCardBg] = useState(initialData.vendorForm.cardBg || '#ffffff');
  const [vendorCardRadius, setVendorCardRadius] = useState(initialData.vendorForm.cardRadius || '16');
  const [vendorHeading, setVendorHeading] = useState(initialData.vendorForm.heading || 'Vendor Information');
  const [vendorSubheading, setVendorSubheading] = useState(initialData.vendorForm.subheading || 'Please confirm your team details for the event.');
  const [vendorSubmitLabel, setVendorSubmitLabel] = useState(initialData.vendorForm.submitLabel || 'Submit Details');
  const [vendorThankYouTitle, setVendorThankYouTitle] = useState(initialData.vendorForm.thankYouTitle || 'Thank You!');
  const [vendorThankYouBody, setVendorThankYouBody] = useState(initialData.vendorForm.thankYouBody || "We've received your details. See you at the event!");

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

  const handleVendorBgChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => setVendorBgPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
    setVendorBgUploading(true);
    try { const url = await uploadImage(file); if (url) setVendorBgUrl(url); else alert('Upload failed.'); }
    finally { setVendorBgUploading(false); }
  };
  const handleRemoveVendorBg = () => { setVendorBgPreview(null); setVendorBgUrl(''); if (vendorBgInputRef.current) vendorBgInputRef.current.value = ''; };

  // ── Gallery upload handlers ──
  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const remaining = GALLERY_MAX - galleryPhotos.length;
    if (remaining <= 0) {
      alert(`You've reached the ${GALLERY_MAX}-photo limit. Remove a photo to add more.`);
      if (galleryInputRef.current) galleryInputRef.current.value = '';
      return;
    }
    const toUpload = Array.from(files).slice(0, remaining);
    if (files.length > remaining) {
      alert(`Only ${remaining} more photo${remaining === 1 ? '' : 's'} can be added (max ${GALLERY_MAX}). The extra files were skipped.`);
    }
    setGalleryUploading(true);
    const newPhotos = [...galleryPhotos];
    for (const file of toUpload) {
      try {
        const url = await uploadImage(file);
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


  return (
    <div className={styles.settingsLayout}>
      {/* ━━ Segmented Control ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <nav className={styles.segmentedControl}>
        {NAV_ITEMS.map(item => (
          <button
            key={item.id}
            type="button"
            className={activeView === item.id ? styles.segmentTabActive : styles.segmentTab}
            onClick={() => setActiveView(item.id)}
          >
            <span className={styles.segmentIcon}>{item.icon}</span>
            {item.label}
          </button>
        ))}
      </nav>

      {/* ━━ Content Area (full width) ━━━━━━━━━━━━━━━━━━━━━━ */}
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
                  <input type="text" id="partner1Name" name="partner1Name" defaultValue={initialData.partner1Name} placeholder="e.g. Alex" required />
                </div>
                <div className={styles.inputGroup}>
                  <label htmlFor="partner2Name">Partner 2 Name</label>
                  <input type="text" id="partner2Name" name="partner2Name" defaultValue={initialData.partner2Name} placeholder="e.g. Jordan" required />
                </div>
              </div>
              <div className={styles.inputGroup}>
                <label htmlFor="heroLabel">Hero Label (Optional)</label>
                <input type="text" id="heroLabel" name="heroLabel" defaultValue={initialData.heroLabel} placeholder="e.g. Together with their families" />
                <span className={styles.sectionHint}>Small line shown above your names in the hero. Leave blank to hide it.</span>
              </div>
            </div>

            {/* Branding */}
            <div className={styles.sectionGroup}>
              <h2 className={styles.sectionTitle}>Branding</h2>
              <p className={styles.sectionHint}>Personalise the accent colour and browser-tab icon.</p>

              <div className={styles.inputGroup} style={{ marginBottom: '0.75rem' }}>
                <label className={styles.checkboxLabel} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <input type="checkbox" checked={customAccent} onChange={e => setCustomAccent(e.target.checked)} />
                  <span>Use a custom accent colour</span>
                </label>
                <span className={styles.sectionHint}>Off keeps the built-in dusty-blue theme.</span>
              </div>
              {customAccent && (
                <div className={styles.inputGroup} style={{ marginBottom: '1rem' }}>
                  <label htmlFor="themeAccentPicker">Accent Colour</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <input
                      type="color"
                      id="themeAccentPicker"
                      value={themeAccent}
                      onChange={e => setThemeAccent(e.target.value)}
                      style={{ width: 48, height: 34, padding: 0, border: 'none', background: 'none', cursor: 'pointer' }}
                    />
                    <input
                      type="text"
                      value={themeAccent}
                      onChange={e => setThemeAccent(e.target.value)}
                      placeholder="#B5A372"
                      style={{ maxWidth: 140 }}
                    />
                  </div>
                  <span className={styles.sectionHint}>Used for buttons, links, and highlights across the site.</span>
                </div>
              )}
              {/* Submitted value: empty when custom accent is off → falls back to the default theme. */}
              <input type="hidden" name="themeAccent" value={customAccent ? themeAccent : ''} />

              <div className={styles.inputGroup}>
                <label>Favicon (browser-tab icon)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                  {faviconUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={faviconUrl} alt="Favicon preview" width={32} height={32} style={{ borderRadius: 6, border: '1px solid #e5e7eb' }} />
                  )}
                  <input type="file" accept="image/png,image/x-icon,image/svg+xml,image/jpeg,image/webp" onChange={handleFaviconChange} />
                  {faviconUploading && <span className={styles.sectionHint}>Uploading…</span>}
                  {faviconUrl && !faviconUploading && (
                    <button
                      type="button"
                      onClick={() => setFaviconUrl('')}
                      style={{ padding: '0.35rem 0.75rem', border: '1px solid #d1d5db', borderRadius: 6, background: 'white', cursor: 'pointer', fontSize: '0.85rem' }}
                    >Remove</button>
                  )}
                </div>
                <span className={styles.sectionHint}>Square PNG works best (e.g. 512×512). Leave empty to use the built-in icon.</span>
              </div>
              <input type="hidden" name="themeFaviconUrl" value={faviconUrl} />
            </div>

            {/* Wedding Date */}
            <div className={styles.sectionGroup}>
              <h2 className={styles.sectionTitle}>Wedding Date</h2>
              <p className={styles.sectionHint}>Shown in the hero, countdown timer, and footer.</p>
              <div className={styles.formRow}>
                <div className={styles.inputGroup}>
                  <label htmlFor="weddingDate">Date (e.g. June 14, 2025)</label>
                  <input type="text" id="weddingDate" name="weddingDate" defaultValue={initialData.weddingDate} placeholder="June 14, 2025" required />
                </div>
                <div className={styles.inputGroup}>
                  <label htmlFor="weddingTimezone">Time Zone</label>
                  <select id="weddingTimezone" name="weddingTimezone" defaultValue={initialData.weddingTimezone}>
                    {TIMEZONE_OPTIONS.map((tz) => (
                      <option key={tz.value} value={tz.value}>{tz.label}</option>
                    ))}
                  </select>
                  <span className={styles.sectionHint}>Anchors the countdown timer so it&apos;s the same for every guest, wherever they are.</span>
                </div>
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
              <p className={styles.sectionHint}>Shown as a hover-to-browse carousel on the landing page; click a photo to open it full screen. Recommended: up to {GALLERY_MAX} photos — keeps the page fast.</p>
              <p className={styles.sectionHint} style={{ fontWeight: 600, color: galleryPhotos.length >= GALLERY_MAX ? '#b45309' : undefined }}>
                {galleryPhotos.length} / {GALLERY_MAX} photos{galleryPhotos.length >= GALLERY_MAX ? ' — limit reached' : ''}
              </p>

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

                {galleryPhotos.length < GALLERY_MAX && (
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
                )}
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
                <label htmlFor="rsvpCeremonyQuestion">Ceremony Question</label>
                <input type="text" id="rsvpCeremonyQuestion" name="rsvpCeremonyQuestion" defaultValue={initialData.rsvpCeremonyQuestion}
                  placeholder="Will you be attending the ceremony?" />
                <p className={styles.fieldHint}>Only shown to attending guests who are invited to the ceremony.</p>
              </div>

              <div className={styles.inputGroup}>
                <label htmlFor="rsvpCeremonyHint">Ceremony Hint</label>
                <input type="text" id="rsvpCeremonyHint" name="rsvpCeremonyHint" defaultValue={initialData.rsvpCeremonyHint}
                  placeholder="You're invited to the ceremony as well as the reception…" />
              </div>

              <div className={styles.formRow}>
                <div className={styles.inputGroup}>
                  <label htmlFor="rsvpCeremonyYesLabel">Ceremony — Yes Label</label>
                  <input type="text" id="rsvpCeremonyYesLabel" name="rsvpCeremonyYesLabel" defaultValue={initialData.rsvpCeremonyYesLabel}
                    placeholder="Yes, we'll be at the ceremony" />
                </div>
                <div className={styles.inputGroup}>
                  <label htmlFor="rsvpCeremonyNoLabel">Ceremony — No Label</label>
                  <input type="text" id="rsvpCeremonyNoLabel" name="rsvpCeremonyNoLabel" defaultValue={initialData.rsvpCeremonyNoLabel}
                    placeholder="Reception only" />
                </div>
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

              <h3 className={styles.subsectionTitle}>🎨 Text Layout Editor</h3>
              <p className={styles.sectionHint}>
                Use the sliders to adjust text sizes and colors. The preview updates live so you can see exactly how your invite will look.
              </p>

              <InviteEditor
                initialP1Layers={initialData.inviteP1Layers}
                initialP2Layers={initialData.inviteP2Layers}
                page1ImageUrl={invitePage1Url}
                page2ImageUrl={invitePage2Url}
                weddingData={{
                  partner1: initialData.partner1Name,
                  partner2: initialData.partner2Name,
                  weddingDate: initialData.weddingDate,
                  ceremonyTime: initialData.ceremonyTime,
                  venueName: initialData.venueName,
                  venueAddress: initialData.venueAddress,
                  giftingHeading: initialData.giftingHeading,
                  giftingMessage: initialData.giftingMessage,
                  giftingPaymentLink: initialData.giftingPaymentLink,
                }}
                onChange={handleEditorChange}
              />
            </div>

            <SaveBar state={invState} showSuccess={invSuccess} isPending={invPending} label="Save Invitation Settings" />
          </form>
        )}

        {/* ──────────────────────── VENDOR FORM ──────────────────────── */}
        {activeView === 'vendor' && (
          <form action={vendorAction} className={styles.form}>

            {/* Section 1: Form Content */}
            <div className={styles.sectionGroup}>
              <h2 className={styles.sectionTitle}>Form Content</h2>
              <p className={styles.sectionHint}>What vendors see when they open their RSVP link.</p>
              <div className={styles.inputGroup}>
                <label htmlFor="vendorFormHeading">Page Heading</label>
                <input type="text" id="vendorFormHeading" name="vendorFormHeading" value={vendorHeading} onChange={e => setVendorHeading(e.target.value)} placeholder="Vendor Information" />
              </div>
              <div className={styles.inputGroup}>
                <label htmlFor="vendorFormSubheading">Instructions</label>
                <textarea id="vendorFormSubheading" name="vendorFormSubheading" rows={2} value={vendorSubheading} onChange={e => setVendorSubheading(e.target.value)} placeholder="Please confirm your team details for the event." />
              </div>
              <div className={styles.inputGroup}>
                <label htmlFor="vendorFormSubmitLabel">Submit Button Text</label>
                <input type="text" id="vendorFormSubmitLabel" name="vendorFormSubmitLabel" value={vendorSubmitLabel} onChange={e => setVendorSubmitLabel(e.target.value)} placeholder="Submit Details" />
              </div>
              <h3 className={styles.subsectionTitle}>After Submission</h3>
              <div className={styles.inputGroup}>
                <label htmlFor="vendorFormThankYouTitle">Confirmation Heading</label>
                <input type="text" id="vendorFormThankYouTitle" name="vendorFormThankYouTitle" value={vendorThankYouTitle} onChange={e => setVendorThankYouTitle(e.target.value)} placeholder="Thank You!" />
              </div>
              <div className={styles.inputGroup}>
                <label htmlFor="vendorFormThankYouBody">Confirmation Message</label>
                <textarea id="vendorFormThankYouBody" name="vendorFormThankYouBody" rows={2} value={vendorThankYouBody} onChange={e => setVendorThankYouBody(e.target.value)} placeholder="We've received your details. See you at the event!" />
              </div>
            </div>

            {/* Section 2: Appearance */}
            <div className={styles.sectionGroup}>
              <h2 className={styles.sectionTitle}>Appearance</h2>
              <p className={styles.sectionHint}>Customize the look of the vendor RSVP page.</p>
              <div className={styles.inputGroup}>
                <label>Background Image</label>
                <div className={styles.photoUploadArea}>
                  {vendorBgPreview ? (
                    <div className={styles.photoPreviewContainer}>
                      <img src={vendorBgPreview} alt="Vendor form background" className={styles.photoPreview} />
                      <button type="button" className={styles.removePhotoBtn} onClick={handleRemoveVendorBg} aria-label="Remove background">✕</button>
                    </div>
                  ) : (
                    <div className={styles.photoDropzone} onClick={() => vendorBgInputRef.current?.click()}>
                      <span className={styles.photoDropzoneIcon}>🏢</span>
                      <span>Click to upload background</span>
                      <span className={styles.photoDropzoneHint}>JPG, PNG — 1920×1080 or larger recommended</span>
                    </div>
                  )}
                  <input ref={vendorBgInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleVendorBgChange} className={styles.hiddenFileInput} />
                  {vendorBgUploading && <p className={styles.uploadingText}>Uploading…</p>}
                </div>
                <input type="hidden" name="vendorFormBackgroundUrl" value={vendorBgUrl} />
              </div>

              <div style={{ display: 'flex', gap: '1rem' }}>
                <div className={styles.inputGroup}>
                  <label>Accent Color</label>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <input type="color" value={vendorAccentColor} onChange={e => setVendorAccentColor(e.target.value)} style={{ width: 36, height: 30, padding: 0, border: '1px solid #d1d5db', borderRadius: '4px', cursor: 'pointer' }} />
                    <input type="text" name="vendorFormAccentColor" value={vendorAccentColor} onChange={e => setVendorAccentColor(e.target.value)} style={{ flex: 1 }} />
                  </div>
                </div>
                <div className={styles.inputGroup}>
                  <label>Heading Color</label>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <input type="color" value={vendorHeadingColor} onChange={e => setVendorHeadingColor(e.target.value)} style={{ width: 36, height: 30, padding: 0, border: '1px solid #d1d5db', borderRadius: '4px', cursor: 'pointer' }} />
                    <input type="text" name="vendorFormHeadingColor" value={vendorHeadingColor} onChange={e => setVendorHeadingColor(e.target.value)} style={{ flex: 1 }} />
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <div className={styles.inputGroup}>
                  <label>Body Text Color</label>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <input type="color" value={vendorBodyColor} onChange={e => setVendorBodyColor(e.target.value)} style={{ width: 36, height: 30, padding: 0, border: '1px solid #d1d5db', borderRadius: '4px', cursor: 'pointer' }} />
                    <input type="text" name="vendorFormBodyColor" value={vendorBodyColor} onChange={e => setVendorBodyColor(e.target.value)} style={{ flex: 1 }} />
                  </div>
                </div>
                <div className={styles.inputGroup}>
                  <label>Card Background</label>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <input type="color" value={vendorCardBg.startsWith('#') ? vendorCardBg : '#ffffff'} onChange={e => setVendorCardBg(e.target.value)}
                      style={{ width: 36, height: 30, padding: 0, border: '1px solid #d1d5db', borderRadius: '4px', cursor: 'pointer' }} />
                    <input type="text" id="vendorFormCardBg" name="vendorFormCardBg" value={vendorCardBg} onChange={e => setVendorCardBg(e.target.value)} style={{ flex: 1 }} />
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <div className={styles.inputGroup} style={{ flex: 2 }}>
                  <label htmlFor="vendorFormHeadingFont">Heading Font</label>
                  <select id="vendorFormHeadingFont" name="vendorFormHeadingFont" value={vendorHeadingFont} onChange={e => setVendorHeadingFont(e.target.value)}>
                    <option value="Playfair Display">Playfair Display</option>
                    <option value="Cormorant Garamond">Cormorant Garamond</option>
                    <option value="Great Vibes">Great Vibes</option>
                    <option value="Dancing Script">Dancing Script</option>
                    <option value="Lora">Lora</option>
                    <option value="Merriweather">Merriweather</option>
                    <option value="Libre Baskerville">Libre Baskerville</option>
                    <option value="Inter">Inter</option>
                    <option value="Montserrat">Montserrat</option>
                    <option value="Raleway">Raleway</option>
                    <option value="Lato">Lato</option>
                    <option value="Josefin Sans">Josefin Sans</option>
                    <option value="Georgia">Georgia</option>
                    <option value="system-ui">System Default</option>
                  </select>
                </div>
                <div className={styles.inputGroup} style={{ flex: 1 }}>
                  <label htmlFor="vendorFormHeadingSize">Size (rem)</label>
                  <input type="number" id="vendorFormHeadingSize" name="vendorFormHeadingSize" value={vendorHeadingSize} onChange={e => setVendorHeadingSize(e.target.value)} min="1" max="4" step="0.125" />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <div className={styles.inputGroup} style={{ flex: 2 }}>
                  <label htmlFor="vendorFormBodyFont">Body Font</label>
                  <select id="vendorFormBodyFont" name="vendorFormBodyFont" value={vendorBodyFont} onChange={e => setVendorBodyFont(e.target.value)}>
                    <option value="Inter">Inter</option>
                    <option value="Cormorant Garamond">Cormorant Garamond</option>
                    <option value="Lora">Lora</option>
                    <option value="Montserrat">Montserrat</option>
                    <option value="Raleway">Raleway</option>
                    <option value="Lato">Lato</option>
                    <option value="Josefin Sans">Josefin Sans</option>
                    <option value="Merriweather">Merriweather</option>
                    <option value="Libre Baskerville">Libre Baskerville</option>
                    <option value="Playfair Display">Playfair Display</option>
                    <option value="system-ui">System Default</option>
                  </select>
                </div>
                <div className={styles.inputGroup} style={{ flex: 1 }}>
                  <label htmlFor="vendorFormBodySize">Size (rem)</label>
                  <input type="number" id="vendorFormBodySize" name="vendorFormBodySize" value={vendorBodySize} onChange={e => setVendorBodySize(e.target.value)} min="0.75" max="2" step="0.0625" />
                </div>
              </div>
              <div className={styles.inputGroup}>
                <label htmlFor="vendorFormCardRadius">Card Corner Radius (px)</label>
                <input type="number" id="vendorFormCardRadius" name="vendorFormCardRadius" value={vendorCardRadius} onChange={e => setVendorCardRadius(e.target.value)} min="0" max="40" placeholder="16" />
              </div>
            </div>

            {/* Section 3: Field Visibility */}
            <div className={styles.sectionGroup}>
              <h2 className={styles.sectionTitle}>Default Form Fields</h2>
              <p className={styles.sectionHint}>Toggle which fields vendors see. You can override per-vendor in the vendor manager.</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem 1.5rem', marginTop: '0.75rem' }}>
                {[
                  { name: 'showStaffAttending', label: 'Staff Attending', default: initialData.vendorForm.showStaffAttending },
                  { name: 'showMealsNeeded', label: 'Meals Needed', default: initialData.vendorForm.showMealsNeeded },
                  { name: 'showDietaryRestrictions', label: 'Dietary Restrictions', default: initialData.vendorForm.showDietaryRestrictions },
                  { name: 'showArrivalTime', label: 'Arrival Time', default: initialData.vendorForm.showArrivalTime },
                  { name: 'showPhone', label: 'Phone Number', default: initialData.vendorForm.showPhone },
                  { name: 'showEmail', label: 'Email Address', default: initialData.vendorForm.showEmail },
                ].map(field => (
                  <label key={field.name} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', padding: '0.5rem 0.75rem', background: '#f9fafb', borderRadius: '6px', border: '1px solid #e5e7eb', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
                    <input type="checkbox" name={field.name} defaultChecked={field.default} style={{ accentColor: 'var(--color-accent)', width: '1.1rem', height: '1.1rem' }} />
                    <span>{field.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Section 4: Live Preview */}
            <div className={styles.sectionGroup}>
              <h2 className={styles.sectionTitle}>Live Preview</h2>
              <p className={styles.sectionHint}>This is how the vendor RSVP page will look with your current settings.</p>
              <div style={{
                position: 'relative', borderRadius: '12px', overflow: 'hidden',
                minHeight: '380px', border: '1px solid #e5e7eb',
              }}>
                {/* Background */}
                {vendorBgPreview ? (
                  <div style={{
                    position: 'absolute', inset: 0,
                    backgroundImage: `url(${vendorBgPreview})`,
                    backgroundSize: 'cover', backgroundPosition: 'center',
                  }} />
                ) : (
                  <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, #f5f0eb, #e8e0d0)' }} />
                )}
                {/* Card */}
                <div style={{
                  position: 'relative', zIndex: 1, display: 'flex',
                  alignItems: 'center', justifyContent: 'center', minHeight: '380px', padding: '2rem',
                }}>
                  <div style={{
                    background: vendorCardBg,
                    borderRadius: `${vendorCardRadius}px`,
                    padding: '2rem 1.75rem', maxWidth: '380px', width: '100%', textAlign: 'center',
                    boxShadow: '0 8px 32px rgba(0,0,0,0.1)',
                  }}>
                    {/* Role badge */}
                    <div style={{
                      display: 'inline-block', padding: '0.2rem 0.6rem', fontSize: '0.65rem',
                      fontWeight: 600, color: vendorAccentColor, background: `${vendorAccentColor}18`,
                      borderRadius: '20px', marginBottom: '0.6rem', textTransform: 'uppercase', letterSpacing: '0.06em',
                    }}>Photographer</div>
                    {/* Heading */}
                    <h3 style={{
                      fontFamily: `'${vendorHeadingFont}', serif`,
                      color: vendorHeadingColor,
                      fontSize: `${vendorHeadingSize}rem`,
                      fontWeight: 700,
                      marginBottom: '0.35rem',
                      lineHeight: 1.2,
                    }}>{vendorHeading}</h3>
                    {/* Subtitle */}
                    <p style={{
                      fontFamily: `'${vendorBodyFont}', sans-serif`,
                      color: vendorBodyColor,
                      fontSize: `${vendorBodySize}rem`,
                      marginBottom: '0.5rem',
                      lineHeight: 1.5,
                    }}>{vendorSubheading}</p>
                    {/* Company name */}
                    <p style={{
                      fontFamily: `'${vendorHeadingFont}', serif`,
                      color: vendorHeadingColor,
                      fontSize: '1.05rem', fontWeight: 600, marginBottom: '1rem',
                    }}>Sample Studios</p>
                    {/* Mock input fields */}
                    <div style={{
                      height: '32px', background: '#f4f4f4', borderRadius: '6px', marginBottom: '0.6rem',
                      border: '1.5px solid #e0d8cc',
                    }} />
                    <div style={{
                      height: '32px', background: '#f4f4f4', borderRadius: '6px', marginBottom: '0.6rem',
                      border: '1.5px solid #e0d8cc',
                    }} />
                    <div style={{
                      height: '56px', background: '#f4f4f4', borderRadius: '6px', marginBottom: '1rem',
                      border: '1.5px solid #e0d8cc',
                    }} />
                    {/* Submit button */}
                    <div style={{
                      padding: '0.6rem 1.5rem', background: vendorAccentColor, color: '#fff',
                      borderRadius: '8px', fontSize: `${vendorBodySize}rem`, fontWeight: 600,
                      fontFamily: `'${vendorBodyFont}', sans-serif`,
                      display: 'inline-block', letterSpacing: '0.02em',
                    }}>{vendorSubmitLabel}</div>
                  </div>
                </div>
              </div>
            </div>

            <SaveBar state={vendorState} showSuccess={vendorSuccess} isPending={vendorPending} label="Save Vendor Form Settings" />
          </form>
        )}
      </div>
    </div>
  );
}
