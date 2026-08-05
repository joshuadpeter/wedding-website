/**
 * Single source of truth for the default content of JSON-backed `wedding_info`
 * sections. Previously these literals were copy-pasted across the read paths
 * (public pages), the admin form seed, and the save-action fallbacks, which let
 * them drift out of sync. Import from here instead.
 */

/** Default copy for the RSVP page (`rsvp_content` section). */
export const RSVP_CONTENT_DEFAULTS = {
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
  ceremonyQuestion: 'Will you be attending the ceremony?',
  ceremonyHint: 'You’re invited to the ceremony as well as the reception. Let us know if you’ll join us for it.',
  ceremonyYesLabel: 'Yes, we’ll be at the ceremony',
  ceremonyNoLabel: 'Reception only',
  partyTitle: 'Who will be joining you?',
  partyHint: 'Please confirm who from your party will be attending.',
  soloMessage: 'This invitation has been reserved exclusively for you. We look forward to celebrating with you!',
  backgroundUrl: '',
};

/** Default gifting/registry block (`gifting` section). */
export const GIFTING_DEFAULTS = {
  visible: false,
  showOnDecline: false,
  heading: 'Gifts & Registry',
  message: '',
  paymentLink: '',
};

/**
 * Default vendor RSVP form settings (`vendor_form` section), stored with these
 * short keys. The public vendor page maps them to `vendorForm*`-prefixed props.
 */
export const VENDOR_FORM_DEFAULTS = {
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
};
