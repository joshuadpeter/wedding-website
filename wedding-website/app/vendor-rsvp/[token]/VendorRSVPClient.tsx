'use client';

import { useState } from 'react';
import { submitVendorRSVP } from './actions';
import type { Database } from '@/lib/database.types';
import styles from './vendor-rsvp.module.css';

// Admin-only fields (notes, field_overrides) are stripped server-side and never reach the browser.
type Vendor = Omit<Database['public']['Tables']['vendors']['Row'], 'notes' | 'field_overrides'>;

interface FormSettings {
  vendorFormHeading: string;
  vendorFormSubheading: string;
  vendorFormSubmitLabel: string;
  vendorFormThankYouTitle: string;
  vendorFormThankYouBody: string;
  vendorFormBackgroundUrl: string;

  vendorFormCardBg: string;
  vendorFormCardRadius: string;
  vendorFormAccentColor: string;
  vendorFormHeadingFont: string;
  vendorFormHeadingSize: string;
  vendorFormBodyFont: string;
  vendorFormBodySize: string;
  vendorFormHeadingColor: string;
  vendorFormBodyColor: string;
}

interface VisibleFields {
  showStaffAttending: boolean;
  showMealsNeeded: boolean;
  showDietaryRestrictions: boolean;
  showArrivalTime: boolean;
  showPhone: boolean;
  showEmail: boolean;
}

export default function VendorRSVPClient({
  vendor,
  formSettings,
  visibleFields,
}: {
  vendor: Vendor;
  formSettings: FormSettings;
  visibleFields: VisibleFields;
}) {
  const [staffAttending, setStaffAttending] = useState(vendor.staff_attending || 0);
  const [mealsNeeded, setMealsNeeded] = useState(vendor.meals_needed || 0);
  const [dietary, setDietary] = useState(vendor.dietary_restrictions || '');
  const [arrivalTime, setArrivalTime] = useState(vendor.arrival_time || '');
  const [phone, setPhone] = useState(vendor.phone || '');
  const [email, setEmail] = useState(vendor.email || '');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    const result = await submitVendorRSVP(vendor.invite_token, {
      staffAttending,
      mealsNeeded,
      dietaryRestrictions: dietary,
      arrivalTime,
      phone,
      email,
    });

    setSubmitting(false);
    if (result.error) {
      setError(result.error);
    } else {
      setSubmitted(true);
    }
  };



  return (
    <div
      className={styles.page}
      style={{
        '--vf-accent': formSettings.vendorFormAccentColor,
        '--vf-heading-font': formSettings.vendorFormHeadingFont,
        '--vf-heading-size': `${formSettings.vendorFormHeadingSize}rem`,
        '--vf-body-font': formSettings.vendorFormBodyFont,
        '--vf-body-size': `${formSettings.vendorFormBodySize}rem`,
        '--vf-heading-color': formSettings.vendorFormHeadingColor,
        '--vf-body-color': formSettings.vendorFormBodyColor,
        '--vf-card-bg': formSettings.vendorFormCardBg,
        '--vf-card-radius': `${formSettings.vendorFormCardRadius}px`,
      } as React.CSSProperties}
    >
      {/* Background */}
      {formSettings.vendorFormBackgroundUrl && (
        <div
          className={styles.background}
          style={{ backgroundImage: `url("${formSettings.vendorFormBackgroundUrl.replace(/["\\]/g, '')}")` }}
        >

        </div>
      )}

      <div className={styles.container}>
        {submitted ? (
          /* ── Thank You ─── */
          <div className={styles.card}>
            <div className={styles.thankYou}>
              <span className={styles.thankYouIcon}>✓</span>
              <h1>{formSettings.vendorFormThankYouTitle}</h1>
              <p>{formSettings.vendorFormThankYouBody}</p>
              <button
                type="button"
                className={styles.updateBtn}
                onClick={() => setSubmitted(false)}
              >
                Update My Details
              </button>
            </div>
          </div>
        ) : (
          /* ── Form ─── */
          <div className={styles.card}>
            <div className={styles.header}>
              <span className={styles.roleBadge}>{vendor.role}</span>
              <h1>{formSettings.vendorFormHeading}</h1>
              <p className={styles.subtitle}>{formSettings.vendorFormSubheading}</p>
              <p className={styles.companyName}>{vendor.company_name}</p>
            </div>

            {vendor.rsvp_responded && (
              <div className={styles.alreadyResponded}>
                ✓ You&apos;ve already submitted. You can update your details below.
              </div>
            )}

            <form onSubmit={handleSubmit} className={styles.form}>
              {visibleFields.showStaffAttending && (
                <div className={styles.inputGroup}>
                  <label htmlFor="staffAttending">How many staff will be on-site?</label>
                  <input
                    type="number"
                    id="staffAttending"
                    min={0}
                    value={staffAttending}
                    onChange={e => setStaffAttending(+e.target.value)}
                  />
                </div>
              )}

              {visibleFields.showMealsNeeded && (
                <div className={styles.inputGroup}>
                  <label htmlFor="mealsNeeded">How many meals are needed?</label>
                  <input
                    type="number"
                    id="mealsNeeded"
                    min={0}
                    value={mealsNeeded}
                    onChange={e => setMealsNeeded(+e.target.value)}
                  />
                </div>
              )}

              {visibleFields.showDietaryRestrictions && (
                <div className={styles.inputGroup}>
                  <label htmlFor="dietary">Any dietary requirements for your team?</label>
                  <textarea
                    id="dietary"
                    rows={3}
                    value={dietary}
                    onChange={e => setDietary(e.target.value)}
                    placeholder="e.g. 2 vegetarian, 1 gluten-free"
                  />
                </div>
              )}

              {visibleFields.showArrivalTime && (
                <div className={styles.inputGroup}>
                  <label htmlFor="arrivalTime">Expected arrival / load-in time</label>
                  <input
                    type="text"
                    id="arrivalTime"
                    value={arrivalTime}
                    onChange={e => setArrivalTime(e.target.value)}
                    placeholder="e.g. 10:00 AM or day before"
                  />
                </div>
              )}

              {visibleFields.showPhone && (
                <div className={styles.inputGroup}>
                  <label htmlFor="phone">Contact phone number</label>
                  <input
                    type="tel"
                    id="phone"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="+1 (555) 123-4567"
                  />
                </div>
              )}

              {visibleFields.showEmail && (
                <div className={styles.inputGroup}>
                  <label htmlFor="email">Contact email</label>
                  <input
                    type="email"
                    id="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="vendor@example.com"
                  />
                </div>
              )}

              {error && <p className={styles.error}>{error}</p>}

              <button type="submit" className={styles.submitBtn} disabled={submitting}>
                {submitting ? 'Submitting…' : formSettings.vendorFormSubmitLabel}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
