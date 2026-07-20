'use server';

import { requireAuth } from '@/lib/auth';
import { revalidatePath } from 'next/cache';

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
      section: 'wedding_date',
      title: formData.get('weddingDate') as string,
      content: formData.get('ceremonyTime') as string,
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
        greeting: (formData.get('rsvpGreeting') as string) || 'Hello {name}, please let us know if you can make it!',
        acceptLabel: (formData.get('rsvpAcceptLabel') as string) || 'Joyfully Accept',
        declineLabel: (formData.get('rsvpDeclineLabel') as string) || 'Regretfully Decline',
        messagePlaceholder: (formData.get('rsvpMessagePlaceholder') as string) || 'Leave a note or song request...',
        thankYouTitle: (formData.get('rsvpThankYouTitle') as string) || 'Thank You, {name}!',
        thankYouBody: (formData.get('rsvpThankYouBody') as string) || "Your RSVP has been recorded. We can't wait to celebrate with you!",
        submitLabel: (formData.get('rsvpSubmitLabel') as string) || 'Submit RSVP',
        declineTitle: (formData.get('rsvpDeclineTitle') as string) || "We'll Miss You, {name}!",
        declineBody: (formData.get('rsvpDeclineBody') as string) || "Thank you for letting us know. We're sorry you won't be able to make it and hope to celebrate with you another time.",
        attendingQuestion: (formData.get('rsvpAttendingQuestion') as string) || 'Will you be attending?',
        partyTitle: (formData.get('rsvpPartyTitle') as string) || 'Who will be joining you?',
        partyHint: (formData.get('rsvpPartyHint') as string) || 'Please confirm who from your party will be attending.',
        soloMessage: (formData.get('rsvpSoloMessage') as string) || 'This invitation has been reserved exclusively for you. We look forward to celebrating with you!',
        backgroundUrl: (formData.get('rsvpBackgroundUrl') as string) || '',
      }),
      updated_at: now,
    },
  ]);
}

/* ━━ Invite Template Settings ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
export async function saveInviteTemplateSettings(prevState: SettingsActionState, formData: FormData): Promise<SettingsActionState> {
  const now = new Date().toISOString();

  return upsertSections([
    {
      section: 'invite_template',
      title: 'Invite Template',
      content: JSON.stringify({
        page1ImageUrl: (formData.get('invitePage1ImageUrl') as string) || '',
        page2ImageUrl: (formData.get('invitePage2ImageUrl') as string) || '',
        guestNameX: parseFloat((formData.get('inviteGuestNameX') as string) || '50') || 50,
        guestNameY: parseFloat((formData.get('inviteGuestNameY') as string) || '30') || 30,
        guestNameFontSize: parseInt((formData.get('inviteGuestNameFontSize') as string) || '48') || 48,
        guestNameColor: (formData.get('inviteGuestNameColor') as string) || '#ffffff',
        qrX: parseFloat((formData.get('inviteQrX') as string) || '50') || 50,
        qrY: parseFloat((formData.get('inviteQrY') as string) || '70') || 70,
        qrSize: parseInt((formData.get('inviteQrSize') as string) || '200') || 200,
        memberListX: parseFloat((formData.get('inviteMemberListX') as string) || '50') || 50,
        memberListY: parseFloat((formData.get('inviteMemberListY') as string) || '30') || 30,
        rsvpByX: parseFloat((formData.get('inviteRsvpByX') as string) || '50') || 50,
        rsvpByY: parseFloat((formData.get('inviteRsvpByY') as string) || '40') || 40,
        rsvpByFontSize: parseInt((formData.get('inviteRsvpByFontSize') as string) || '24') || 24,
        rsvpByColor: (formData.get('inviteRsvpByColor') as string) || '#ffffff',
      }),
      updated_at: now,
    },
  ]);
}
