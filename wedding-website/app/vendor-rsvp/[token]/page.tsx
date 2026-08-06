import { supabaseAdmin } from '@/lib/supabase';
import { notFound } from 'next/navigation';
import { VENDOR_FORM_DEFAULTS as VF } from '@/lib/settings-defaults';
import { googleFontsUrl } from '@/lib/google-fonts';
import VendorRSVPClient from './VendorRSVPClient';

// Default form settings, using the prefixed keys the client component expects,
// sourced from the shared short-key defaults so the values stay in one place.
const DEFAULT_FORM_SETTINGS = {
  vendorFormHeading: VF.heading,
  vendorFormSubheading: VF.subheading,
  vendorFormSubmitLabel: VF.submitLabel,
  vendorFormThankYouTitle: VF.thankYouTitle,
  vendorFormThankYouBody: VF.thankYouBody,
  vendorFormBackgroundUrl: VF.backgroundUrl,

  vendorFormCardBg: VF.cardBg,
  vendorFormCardRadius: VF.cardRadius,
  vendorFormAccentColor: VF.accentColor,
  vendorFormHeadingFont: VF.headingFont,
  vendorFormHeadingSize: VF.headingSize,
  vendorFormBodyFont: VF.bodyFont,
  vendorFormBodySize: VF.bodySize,
  vendorFormHeadingColor: VF.headingColor,
  vendorFormBodyColor: VF.bodyColor,
  // Default field visibility
  showStaffAttending: VF.showStaffAttending,
  showMealsNeeded: VF.showMealsNeeded,
  showDietaryRestrictions: VF.showDietaryRestrictions,
  showArrivalTime: VF.showArrivalTime,
  showPhone: VF.showPhone,
  showEmail: VF.showEmail,
};

export default async function VendorRSVPPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  // Public, unauthenticated flow — read via the service-role client (bypasses RLS)
  // and scope strictly by the unguessable invite token, exactly like the guest RSVP flow.
  const { data: vendor, error } = await supabaseAdmin
    .from('vendors')
    .select('*')
    .eq('invite_token', token)
    .single();

  if (error || !vendor) {
    notFound();
  }

  // Fetch vendor form settings from wedding_info
  const { data: settingsRow } = await supabaseAdmin
    .from('wedding_info')
    .select('content')
    .eq('section', 'vendor_form')
    .single();

  let formSettings = { ...DEFAULT_FORM_SETTINGS };
  if (settingsRow?.content) {
    try {
      const parsed = JSON.parse(settingsRow.content);
      // Map DB short keys → prefixed keys the client component expects
      formSettings = {
        ...DEFAULT_FORM_SETTINGS,
        vendorFormHeading: parsed.heading ?? DEFAULT_FORM_SETTINGS.vendorFormHeading,
        vendorFormSubheading: parsed.subheading ?? DEFAULT_FORM_SETTINGS.vendorFormSubheading,
        vendorFormSubmitLabel: parsed.submitLabel ?? DEFAULT_FORM_SETTINGS.vendorFormSubmitLabel,
        vendorFormThankYouTitle: parsed.thankYouTitle ?? DEFAULT_FORM_SETTINGS.vendorFormThankYouTitle,
        vendorFormThankYouBody: parsed.thankYouBody ?? DEFAULT_FORM_SETTINGS.vendorFormThankYouBody,
        vendorFormBackgroundUrl: parsed.backgroundUrl ?? DEFAULT_FORM_SETTINGS.vendorFormBackgroundUrl,

        vendorFormCardBg: parsed.cardBg ?? DEFAULT_FORM_SETTINGS.vendorFormCardBg,
        vendorFormCardRadius: parsed.cardRadius ?? DEFAULT_FORM_SETTINGS.vendorFormCardRadius,
        vendorFormAccentColor: parsed.accentColor ?? DEFAULT_FORM_SETTINGS.vendorFormAccentColor,
        vendorFormHeadingFont: parsed.headingFont ?? DEFAULT_FORM_SETTINGS.vendorFormHeadingFont,
        vendorFormHeadingSize: parsed.headingSize ?? DEFAULT_FORM_SETTINGS.vendorFormHeadingSize,
        vendorFormBodyFont: parsed.bodyFont ?? DEFAULT_FORM_SETTINGS.vendorFormBodyFont,
        vendorFormBodySize: parsed.bodySize ?? DEFAULT_FORM_SETTINGS.vendorFormBodySize,
        vendorFormHeadingColor: parsed.headingColor ?? DEFAULT_FORM_SETTINGS.vendorFormHeadingColor,
        vendorFormBodyColor: parsed.bodyColor ?? DEFAULT_FORM_SETTINGS.vendorFormBodyColor,
        showStaffAttending: parsed.showStaffAttending ?? DEFAULT_FORM_SETTINGS.showStaffAttending,
        showMealsNeeded: parsed.showMealsNeeded ?? DEFAULT_FORM_SETTINGS.showMealsNeeded,
        showDietaryRestrictions: parsed.showDietaryRestrictions ?? DEFAULT_FORM_SETTINGS.showDietaryRestrictions,
        showArrivalTime: parsed.showArrivalTime ?? DEFAULT_FORM_SETTINGS.showArrivalTime,
        showPhone: parsed.showPhone ?? DEFAULT_FORM_SETTINGS.showPhone,
        showEmail: parsed.showEmail ?? DEFAULT_FORM_SETTINGS.showEmail,
      };
    } catch { /* use defaults */ }
  }

  // Resolve field visibility: per-vendor overrides take priority over global settings
  const overrides = (vendor.field_overrides as Record<string, boolean>) || {};
  const visibleFields = {
    showStaffAttending: overrides.showStaffAttending ?? formSettings.showStaffAttending,
    showMealsNeeded: overrides.showMealsNeeded ?? formSettings.showMealsNeeded,
    showDietaryRestrictions: overrides.showDietaryRestrictions ?? formSettings.showDietaryRestrictions,
    showArrivalTime: overrides.showArrivalTime ?? formSettings.showArrivalTime,
    showPhone: overrides.showPhone ?? formSettings.showPhone,
    showEmail: overrides.showEmail ?? formSettings.showEmail,
  };

  // Don't ship admin-only internal fields to the browser. Field visibility is already
  // resolved above, so `notes` and `field_overrides` are never needed client-side.
  const { notes: _notes, field_overrides: _fieldOverrides, ...safeVendor } = vendor;

  // Only the two configured families — not every pickable font. React hoists
  // this into <head>; null when both are system stacks (Georgia/system-ui).
  const fontsHref = googleFontsUrl([
    formSettings.vendorFormHeadingFont,
    formSettings.vendorFormBodyFont,
  ]);

  return (
    <>
      {fontsHref && <link rel="stylesheet" href={fontsHref} />}
      <VendorRSVPClient
        vendor={safeVendor}
        formSettings={formSettings}
        visibleFields={visibleFields}
      />
    </>
  );
}

