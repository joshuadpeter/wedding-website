import { createClient } from '@/utils/supabase/server';
import { notFound } from 'next/navigation';
import VendorRSVPClient from './VendorRSVPClient';

// Default form settings (using the prefixed keys the client component expects)
const DEFAULT_FORM_SETTINGS = {
  vendorFormHeading: 'Vendor Information',
  vendorFormSubheading: 'Please confirm your team details for the event.',
  vendorFormSubmitLabel: 'Submit Details',
  vendorFormThankYouTitle: 'Thank You!',
  vendorFormThankYouBody: "We've received your details. See you at the event!",
  vendorFormBackgroundUrl: '',

  vendorFormCardBg: '#ffffff',
  vendorFormCardRadius: '16',
  vendorFormAccentColor: '#d4af37',
  vendorFormHeadingFont: 'Playfair Display',
  vendorFormHeadingSize: '1.75',
  vendorFormBodyFont: 'Inter',
  vendorFormBodySize: '0.9375',
  vendorFormHeadingColor: '#1a1a2e',
  vendorFormBodyColor: '#333',
  // Default field visibility
  showStaffAttending: true,
  showMealsNeeded: true,
  showDietaryRestrictions: true,
  showArrivalTime: true,
  showPhone: false,
  showEmail: false,
};

export default async function VendorRSVPPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = await createClient();

  // Look up vendor by token
  const { data: vendor, error } = await supabase
    .from('vendors')
    .select('*')
    .eq('invite_token', token)
    .single();

  if (error || !vendor) {
    notFound();
  }

  // Fetch vendor form settings from wedding_info
  const { data: settingsRow } = await supabase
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

  return (
    <VendorRSVPClient
      vendor={vendor}
      formSettings={formSettings}
      visibleFields={visibleFields}
    />
  );
}

