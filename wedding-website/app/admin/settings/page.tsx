import { createClient } from '@/utils/supabase/server';
import SettingsForm from './SettingsForm';
import styles from './settings.module.css';
import type { WeddingInfoMap } from '@/app/page';

// Helper to safely parse JSON content with a fallback
function parseJsonContent(content: string | undefined, defaults: Record<string, string>): Record<string, string> {
  if (!content) return defaults;
  try {
    return JSON.parse(content);
  } catch {
    // Legacy format: content was a plain string (e.g. "4:00 PM")
    return defaults;
  }
}

function defaultSchedule() {
  return [
    { time: '4:00 PM', title: 'Guest Arrival', description: 'Guests are welcomed with refreshments', icon: '🥂', ceremonyOnly: true },
    { time: '4:00 PM', title: 'Ceremony', description: 'Join us for an intimate ceremony as we exchange our vows surrounded by loved ones.', icon: '💒', ceremonyOnly: true },
    { time: '5:00 PM', title: 'Cocktail Hour', description: "Enjoy drinks and hors d'oeuvres while we sneak away for a few photos.", icon: '🍸', ceremonyOnly: false },
    { time: '6:30 PM', title: 'Reception & Dinner', description: "Dinner, toasts, cake, and dancing — let's celebrate the night away!", icon: '🍽️', ceremonyOnly: false },
    { time: '6:30 PM', title: 'Dancing', description: "Let's dance the night away!", icon: '💃', ceremonyOnly: false },
    { time: '11:00 PM', title: 'Farewell', description: 'Sparkler send-off', icon: '✨', ceremonyOnly: false },
  ];
}

export default async function SettingsPage() {
  const supabase = await createClient();
  
  // Fetch all wedding info
  const { data: infoList } = await supabase
    .from('wedding_info')
    .select('*');

  // Convert array to a keyed object
  const infoData = (infoList || []).reduce<WeddingInfoMap>((acc, item) => {
    acc[item.section] = item;
    return acc;
  }, {} as WeddingInfoMap);

  // Parse event card data (stored as JSON in content field)
  const ceremonyData = parseJsonContent(infoData.ceremony?.content, {
    time: '4:00 PM',
    description: 'Join us for an intimate ceremony as we exchange our vows surrounded by loved ones.'
  });
  const cocktailData = parseJsonContent(infoData.cocktail?.content, {
    time: '5:00 PM',
    description: "Enjoy drinks and hors d'oeuvres while we sneak away for a few photos."
  });
  const receptionData = parseJsonContent(infoData.reception?.content, {
    time: '6:30 PM',
    description: "Dinner, toasts, cake, and dancing — let's celebrate the night away!"
  });

  // Helper to parse a JSON section with typed defaults
  function parseSection<T extends object>(section: string, defaults: T): T {
    try { return { ...defaults, ...JSON.parse(infoData[section]?.content || '{}') }; }
    catch { return defaults; }
  }

  const gifting = parseSection('gifting', {
    visible: false, showOnDecline: false, heading: 'Gifts & Registry', message: '', paymentLink: '',
  });
  const rsvpContent = parseSection('rsvp_content', {
    greeting: 'Hello {name}, please let us know if you can make it!',
    acceptLabel: 'Joyfully Accept',
    declineLabel: 'Regretfully Decline',
    messagePlaceholder: 'Leave a note or song request...',
    thankYouTitle: 'Thank You, {name}!',
    thankYouBody: "Your RSVP has been recorded. We can't wait to celebrate with you!",
    submitLabel: 'Submit RSVP',
    declineTitle: "We'll Miss You, {name}!",
    declineBody: "Thank you for letting us know. We're sorry you won't be able to make it and hope to celebrate with you another time.",
    attendingQuestion: 'Will you be attending?',
    partyTitle: 'Who will be joining you?',
    partyHint: 'Please confirm who from your party will be attending.',
    soloMessage: 'This invitation has been reserved exclusively for you. We look forward to celebrating with you!',
    backgroundUrl: '',
  });
  const inviteTemplate = parseSection('invite_template', {
    page1ImageUrl: '', page2ImageUrl: '',
    // v2 layer arrays
    p1Layers: undefined as any,
    p2Layers: undefined as any,
    // Legacy editor config
    coupleNameSize: 0.052, ampersandSize: 0.07, inviteTextSize: 0.016,
    dateSize: 0.035, venueNameSize: 0.026, venueAddressSize: 0.017,
    timeSize: 0.045, receptionTextSize: 0.038, rsvpDeadlineSize: 0.015,
    primaryColor: '#1a2844', secondaryColor: '#2c3e5a',
    p2PrimaryNameSize: 0.035, p2HeadingSize: 0.03, p2MemberNameSize: 0.022,
    p2ScanTextSize: 0.016, p2RsvpSize: 0.015, qrSizeMultiplier: 0.3,
    // Legacy
    guestNameX: 50, guestNameY: 30, guestNameFontSize: 48, guestNameColor: '#ffffff',
    qrX: 50, qrY: 70, qrSize: 200,
    memberListX: 50, memberListY: 30,
    rsvpByX: 50, rsvpByY: 40, rsvpByFontSize: 24, rsvpByColor: '#ffffff',
  });

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Website Content Settings</h1>
        <p className={styles.subtitle}>Manage all text, dates, and details that appear on your public wedding page.</p>
      </div>

      <div className={styles.card}>
        <SettingsForm 
          initialData={{
            partner1Name: infoData.couple?.title || 'Joshua',
            partner2Name: infoData.couple?.content || 'Sasha',
            weddingDate: infoData.wedding_date?.title || 'October 10, 2026',
            ceremonyTime: ceremonyData.time,
            guestArrivalTime: ceremonyData.arrivalTime || '',
            ceremonyDescription: ceremonyData.description,
            cocktailTime: cocktailData.time,
            cocktailDescription: cocktailData.description,
            receptionTime: receptionData.time,
            receptionDescription: receptionData.description,
            storyTitle: infoData.our_story?.title || 'Our Story',
            storyContent: infoData.our_story?.content || "Every love story is beautiful, but ours is our favorite.\n\nFrom the moment we met, we knew there was something special between us. What started as a simple hello blossomed into a love story we never could have imagined. Through laughter and adventures, quiet moments and grand gestures, we found our forever in each other.\n\nNow we invite you to join us as we begin our next chapter — surrounded by the people we love most.",
            scheduleEvents: (() => {
              try {
                const parsed = JSON.parse(infoData.schedule?.content || '');
                return Array.isArray(parsed) && parsed.length > 0 ? parsed : defaultSchedule();
              } catch {
                return defaultSchedule();
              }
            })(),
            venueName: infoData.venue?.title || 'Venue Name',
            venueAddress: infoData.venue?.content || "123 Beautiful Venue Lane\nCity, State 00000",
            venueMapUrl: infoData.venue_map_url?.content || '',
            venueMapEmbed: infoData.venue_map_embed?.content || '',
            storyPhotoUrl: infoData.story_photo?.content || '',
            rsvpExpiredMessage: infoData.rsvp_expired?.content || "We're sorry, the RSVP deadline for this invitation has passed. If you need to make changes, please contact us directly.",
            galleryPhotos: (() => {
              try {
                const parsed = JSON.parse(infoData.gallery?.content || '[]');
                return Array.isArray(parsed) ? parsed : [];
              } catch { return []; }
            })(),
            // Phase 2a: Gifting
            giftingVisible: gifting.visible,
            giftingShowOnDecline: gifting.showOnDecline ?? false,
            giftingHeading: gifting.heading,
            giftingMessage: gifting.message,
            giftingPaymentLink: gifting.paymentLink,
            // Phase 2b: RSVP Content
            rsvpGreeting: rsvpContent.greeting,
            rsvpAcceptLabel: rsvpContent.acceptLabel,
            rsvpDeclineLabel: rsvpContent.declineLabel,
            rsvpMessagePlaceholder: rsvpContent.messagePlaceholder,
            rsvpThankYouTitle: rsvpContent.thankYouTitle,
            rsvpThankYouBody: rsvpContent.thankYouBody,
            rsvpSubmitLabel: rsvpContent.submitLabel,
            rsvpDeclineTitle: rsvpContent.declineTitle,
            rsvpDeclineBody: rsvpContent.declineBody,
            rsvpAttendingQuestion: rsvpContent.attendingQuestion,
            rsvpPartyTitle: rsvpContent.partyTitle,
            rsvpPartyHint: rsvpContent.partyHint,
            rsvpSoloMessage: rsvpContent.soloMessage,
            rsvpBackgroundUrl: rsvpContent.backgroundUrl,
            // Phase 2c: Invite Template
            invitePage1ImageUrl: inviteTemplate.page1ImageUrl,
            invitePage2ImageUrl: inviteTemplate.page2ImageUrl,
            // v2 Layer arrays
            inviteP1Layers: inviteTemplate.p1Layers,
            inviteP2Layers: inviteTemplate.p2Layers,
            // Phase 7: Vendor Form Settings
            vendorForm: parseSection('vendor_form', {
              backgroundUrl: '',
              cardBg: '#ffffff',
              cardRadius: '16',
              accentColor: '#d4af37',
              headingFont: 'Playfair Display',
              headingSize: '1.75',
              bodyFont: 'Inter',
              bodySize: '0.9375',
              headingColor: '#1a1a2e',
              bodyColor: '#333',
              heading: 'Vendor Information',
              subheading: 'Please confirm your team details for the event.',
              submitLabel: 'Submit Details',
              thankYouTitle: 'Thank You!',
              thankYouBody: "We've received your details. See you at the event!",
              showStaffAttending: true,
              showMealsNeeded: true,
              showDietaryRestrictions: true,
              showArrivalTime: true,
              showPhone: false,
              showEmail: false,
            }),
          }} 
        />
      </div>
    </div>
  );
}
