import 'server-only';
import { cache } from 'react';
import { createClient } from '@/utils/supabase/server';

export interface ThemeSettings {
  /** Validated hex accent color (e.g. "#b5a372"), or null to use the CSS default. */
  accent: string | null;
  /** Uploaded favicon URL, or null for the built-in icon. */
  faviconUrl: string | null;
}

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/**
 * Reads the optional `theme` setting (accent color + favicon) from wedding_info.
 * Cached per request. Values are validated here so callers can trust them:
 * `accent` is always a safe hex string or null.
 */
export const getThemeSettings = cache(async (): Promise<ThemeSettings> => {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from('wedding_info')
      .select('content')
      .eq('section', 'theme')
      .maybeSingle();
    if (data?.content) {
      const t = JSON.parse(data.content);
      const accent = typeof t.accent === 'string' && HEX.test(t.accent.trim()) ? t.accent.trim() : null;
      const faviconUrl = typeof t.faviconUrl === 'string' && t.faviconUrl.trim() ? t.faviconUrl.trim() : null;
      return { accent, faviconUrl };
    }
  } catch { /* malformed or missing → defaults */ }
  return { accent: null, faviconUrl: null };
});
