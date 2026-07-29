/**
 * Curated list of IANA time zones for the wedding-date countdown setting.
 * Value = IANA identifier (DST-aware); label = human-friendly name.
 * Extend freely — any valid IANA zone works with the countdown helper.
 */
export const TIMEZONE_OPTIONS: Array<{ value: string; label: string }> = [
  // Caribbean & Americas
  { value: 'America/Port_of_Spain', label: 'Trinidad & Tobago / Atlantic (AST, −04:00)' },
  { value: 'America/Barbados', label: 'Barbados (AST, −04:00)' },
  { value: 'America/Jamaica', label: 'Jamaica (EST, −05:00)' },
  { value: 'America/New_York', label: 'US Eastern — New York (ET)' },
  { value: 'America/Chicago', label: 'US Central — Chicago (CT)' },
  { value: 'America/Denver', label: 'US Mountain — Denver (MT)' },
  { value: 'America/Los_Angeles', label: 'US Pacific — Los Angeles (PT)' },
  { value: 'America/Toronto', label: 'Canada Eastern — Toronto' },
  { value: 'America/Vancouver', label: 'Canada Pacific — Vancouver' },
  { value: 'America/Mexico_City', label: 'Mexico City' },
  { value: 'America/Bogota', label: 'Colombia — Bogotá' },
  { value: 'America/Sao_Paulo', label: 'Brazil — São Paulo' },
  { value: 'America/Argentina/Buenos_Aires', label: 'Argentina — Buenos Aires' },
  // Europe & Africa
  { value: 'Europe/London', label: 'UK — London (GMT/BST)' },
  { value: 'Europe/Dublin', label: 'Ireland — Dublin' },
  { value: 'Europe/Paris', label: 'Central Europe — Paris' },
  { value: 'Europe/Berlin', label: 'Central Europe — Berlin' },
  { value: 'Europe/Madrid', label: 'Spain — Madrid' },
  { value: 'Europe/Rome', label: 'Italy — Rome' },
  { value: 'Europe/Athens', label: 'Greece — Athens' },
  { value: 'Europe/Moscow', label: 'Russia — Moscow' },
  { value: 'Africa/Lagos', label: 'Nigeria — Lagos (WAT)' },
  { value: 'Africa/Cairo', label: 'Egypt — Cairo' },
  { value: 'Africa/Johannesburg', label: 'South Africa — Johannesburg' },
  // Middle East & Asia
  { value: 'Asia/Dubai', label: 'UAE — Dubai (GST)' },
  { value: 'Asia/Karachi', label: 'Pakistan — Karachi' },
  { value: 'Asia/Kolkata', label: 'India — Kolkata (IST)' },
  { value: 'Asia/Dhaka', label: 'Bangladesh — Dhaka' },
  { value: 'Asia/Bangkok', label: 'Thailand — Bangkok' },
  { value: 'Asia/Singapore', label: 'Singapore' },
  { value: 'Asia/Hong_Kong', label: 'Hong Kong' },
  { value: 'Asia/Shanghai', label: 'China — Shanghai' },
  { value: 'Asia/Tokyo', label: 'Japan — Tokyo' },
  { value: 'Asia/Seoul', label: 'South Korea — Seoul' },
  // Oceania
  { value: 'Australia/Perth', label: 'Australia — Perth' },
  { value: 'Australia/Sydney', label: 'Australia — Sydney' },
  { value: 'Pacific/Auckland', label: 'New Zealand — Auckland' },
];

/** Default when no timezone has been chosen — matches the original site's −04:00 pin. */
export const DEFAULT_TIMEZONE = 'America/Port_of_Spain';

/** Whether a string is one of the offered IANA zones. */
export function isValidTimezone(tz: string | undefined | null): boolean {
  return !!tz && TIMEZONE_OPTIONS.some((o) => o.value === tz);
}
