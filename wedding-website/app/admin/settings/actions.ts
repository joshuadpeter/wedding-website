'use server';

import { requireAuth } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { DEFAULT_TIMEZONE, isValidTimezone } from '@/lib/timezones';
import { RSVP_CONTENT_DEFAULTS as RC } from '@/lib/settings-defaults';

export type SettingsActionState = { success: boolean; timestamp: number; error?: string } | null;

/* ━━ Helper ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
async function upsertSections(sections: Array<{ section: string; title: string; content: string; updated_at: string }>) {
  const { supabase } = await requireAuth();

  // Try upsert first (requires UNIQUE constraint on `section`)
  const { error } = await supabase
    .from('wedding_info')
    .upsert(sections, { onConflict: 'section' });

  if (!error) {
    revalidatePath('/');
    revalidatePath('/admin/settings');
    return { success: true, timestamp: Date.now() } as SettingsActionState;
  }

  // Fallback: delete + insert individually (works without UNIQUE constraint)
  for (const s of sections) {
    await supabase.from('wedding_info').delete().eq('section', s.section);
    const { error: insertErr } = await supabase.from('wedding_info').insert(s);
    if (insertErr) {
      return { success: false, timestamp: Date.now(), error: insertErr.message } as SettingsActionState;
    }
  }

  revalidatePath('/');
  revalidatePath('/admin/settings');
  return { success: true, timestamp: Date.now() } as SettingsActionState;
}

/* ━━ Homepage Settings ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
export async function saveHomepageSettings(prevState: SettingsActionState, formData: FormData): Promise<SettingsActionState> {
  const now = new Date().toISOString();

  return upsertSections([
    {
      section: 'couple',
      title: formData.get('partner1Name') as string,
      content: formData.get('partner2Name') as string,
      updated_at: now,
    },
    {
      section: 'hero_label',
      title: 'Hero Label',
      // Small line above the names in the hero (e.g. "Together with their
      // families"). Blank hides it entirely.
      content: ((formData.get('heroLabel') as string) || '').trim(),
      updated_at: now,
    },
    {
      section: 'theme',
      title: 'Theme',
      // Accent colour + favicon. Blank accent → the built-in theme is used.
      content: JSON.stringify({
        accent: ((formData.get('themeAccent') as string) || '').trim(),
        faviconUrl: ((formData.get('themeFaviconUrl') as string) || '').trim(),
      }),
      updated_at: now,
    },
    {
      section: 'wedding_date',
      title: formData.get('weddingDate') as string,
      content: formData.get('ceremonyTime') as string,
      updated_at: now,
    },
    {
      section: 'wedding_timezone',
      title: 'Wedding Time Zone',
      content: isValidTimezone(formData.get('weddingTimezone') as string)
        ? (formData.get('weddingTimezone') as string)
        : DEFAULT_TIMEZONE,
      updated_at: now,
    },
    {
      section: 'our_story',
      title: formData.get('storyTitle') as string,
      content: formData.get('storyContent') as string,
      updated_at: now,
    },
    {
      section: 'ceremony',
      title: 'Ceremony',
      content: JSON.stringify({
        time: formData.get('ceremonyTime') as string,
        arrivalTime: (formData.get('guestArrivalTime') as string) || '',
        description: formData.get('ceremonyDescription') as string,
      }),
      updated_at: now,
    },
    {
      section: 'cocktail',
      title: 'Cocktail Hour',
      content: JSON.stringify({
        time: formData.get('cocktailTime') as string,
        description: formData.get('cocktailDescription') as string,
      }),
      updated_at: now,
    },
    {
      section: 'reception',
      title: 'Reception',
      content: JSON.stringify({
        time: formData.get('receptionTime') as string,
        description: formData.get('receptionDescription') as string,
      }),
      updated_at: now,
    },
    {
      section: 'schedule',
      title: 'Schedule',
      content: (formData.get('scheduleEvents') as string) || '[]',
      updated_at: now,
    },
    {
      section: 'venue',
      title: formData.get('venueName') as string,
      content: formData.get('venueAddress') as string,
      updated_at: now,
    },
    {
      section: 'venue_map_url',
      title: 'Venue Map URL',
      content: (formData.get('venueMapUrl') as string) || '',
      updated_at: now,
    },
    {
      section: 'venue_map_embed',
      title: 'Venue Map Embed',
      content: (formData.get('venueMapEmbed') as string) || '',
      updated_at: now,
    },
    {
      section: 'story_photo',
      title: 'Story Photo',
      content: (formData.get('storyPhotoUrl') as string) || '',
      updated_at: now,
    },
    {
      section: 'gifting',
      title: (formData.get('giftingHeading') as string) || 'Gifts & Registry',
      content: JSON.stringify({
        visible: formData.get('giftingVisible') === 'on',
        showOnDecline: formData.get('giftingShowOnDecline') === 'on',
        heading: (formData.get('giftingHeading') as string) || 'Gifts & Registry',
        message: (formData.get('giftingMessage') as string) || '',
        paymentLink: (formData.get('giftingPaymentLink') as string) || '',
      }),
      updated_at: now,
    },
    {
      section: 'gallery',
      title: 'Photo Gallery',
      content: (formData.get('galleryPhotos') as string) || '[]',
      updated_at: now,
    },
  ]);
}

/* ━━ RSVP Page Settings ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
export async function saveRsvpSettings(prevState: SettingsActionState, formData: FormData): Promise<SettingsActionState> {
  const now = new Date().toISOString();

  return upsertSections([
    {
      section: 'rsvp_expired',
      title: 'RSVP Expired',
      content: formData.get('rsvpExpiredMessage') as string,
      updated_at: now,
    },
    {
      section: 'rsvp_content',
      title: 'RSVP Page Content',
      content: JSON.stringify({
        greeting: (formData.get('rsvpGreeting') as string) || RC.greeting,
        acceptLabel: (formData.get('rsvpAcceptLabel') as string) || RC.acceptLabel,
        declineLabel: (formData.get('rsvpDeclineLabel') as string) || RC.declineLabel,
        messagePlaceholder: (formData.get('rsvpMessagePlaceholder') as string) || RC.messagePlaceholder,
        thankYouTitle: (formData.get('rsvpThankYouTitle') as string) || RC.thankYouTitle,
        thankYouBody: (formData.get('rsvpThankYouBody') as string) || RC.thankYouBody,
        submitLabel: (formData.get('rsvpSubmitLabel') as string) || RC.submitLabel,
        declineTitle: (formData.get('rsvpDeclineTitle') as string) || RC.declineTitle,
        declineBody: (formData.get('rsvpDeclineBody') as string) || RC.declineBody,
        attendingQuestion: (formData.get('rsvpAttendingQuestion') as string) || RC.attendingQuestion,
        ceremonyQuestion: (formData.get('rsvpCeremonyQuestion') as string) || RC.ceremonyQuestion,
        ceremonyHint: (formData.get('rsvpCeremonyHint') as string) ?? RC.ceremonyHint,
        ceremonyYesLabel: (formData.get('rsvpCeremonyYesLabel') as string) || RC.ceremonyYesLabel,
        ceremonyNoLabel: (formData.get('rsvpCeremonyNoLabel') as string) || RC.ceremonyNoLabel,
        partyTitle: (formData.get('rsvpPartyTitle') as string) || RC.partyTitle,
        partyHint: (formData.get('rsvpPartyHint') as string) || RC.partyHint,
        soloMessage: (formData.get('rsvpSoloMessage') as string) || RC.soloMessage,
        backgroundUrl: (formData.get('rsvpBackgroundUrl') as string) || RC.backgroundUrl,
      }),
      updated_at: now,
    },
  ]);
}

/* ━━ Invite Template Settings ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
export async function saveInviteTemplateSettings(prevState: SettingsActionState, formData: FormData): Promise<SettingsActionState> {
  const now = new Date().toISOString();

  // Parse v2 layer arrays from hidden inputs
  let p1Layers;
  let p2Layers;
  try { p1Layers = JSON.parse((formData.get('inviteP1Layers') as string) || 'null'); } catch { p1Layers = undefined; }
  try { p2Layers = JSON.parse((formData.get('inviteP2Layers') as string) || 'null'); } catch { p2Layers = undefined; }

  return upsertSections([
    {
      section: 'invite_template',
      title: 'Invite Template',
      content: JSON.stringify({
        page1ImageUrl: (formData.get('invitePage1ImageUrl') as string) || '',
        page2ImageUrl: (formData.get('invitePage2ImageUrl') as string) || '',
        p1Layers,
        p2Layers,
      }),
      updated_at: now,
    },
  ]);
}

/* ━━ Vendor Form Settings ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
export async function saveVendorFormSettings(prevState: SettingsActionState, formData: FormData): Promise<SettingsActionState> {
  const now = new Date().toISOString();

  return upsertSections([
    {
      section: 'vendor_form',
      title: 'Vendor Form Settings',
      content: JSON.stringify({
        // Design
        backgroundUrl: (formData.get('vendorFormBackgroundUrl') as string) || '',
        cardBg: (formData.get('vendorFormCardBg') as string) || '#ffffff',
        cardRadius: (formData.get('vendorFormCardRadius') as string) || '16',
        accentColor: (formData.get('vendorFormAccentColor') as string) || '#d4af37',
        // Typography
        headingFont: (formData.get('vendorFormHeadingFont') as string) || 'Playfair Display',
        headingSize: (formData.get('vendorFormHeadingSize') as string) || '1.75',
        bodyFont: (formData.get('vendorFormBodyFont') as string) || 'Inter',
        bodySize: (formData.get('vendorFormBodySize') as string) || '0.9375',
        headingColor: (formData.get('vendorFormHeadingColor') as string) || '#1a1a2e',
        bodyColor: (formData.get('vendorFormBodyColor') as string) || '#333',
        // Content
        heading: (formData.get('vendorFormHeading') as string) || 'Vendor Information',
        subheading: (formData.get('vendorFormSubheading') as string) || 'Please confirm your team details for the event.',
        submitLabel: (formData.get('vendorFormSubmitLabel') as string) || 'Submit Details',
        thankYouTitle: (formData.get('vendorFormThankYouTitle') as string) || 'Thank You!',
        thankYouBody: (formData.get('vendorFormThankYouBody') as string) || "We've received your details. See you at the event!",
        // Field visibility
        showStaffAttending: formData.get('showStaffAttending') === 'on',
        showMealsNeeded: formData.get('showMealsNeeded') === 'on',
        showDietaryRestrictions: formData.get('showDietaryRestrictions') === 'on',
        showArrivalTime: formData.get('showArrivalTime') === 'on',
        showPhone: formData.get('showPhone') === 'on',
        showEmail: formData.get('showEmail') === 'on',
      }),
      updated_at: now,
    },
  ]);
}
