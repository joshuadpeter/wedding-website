/**
 * Bulk invite export: joining the two invite pages into one shareable image,
 * and splitting the download into per-tag archives.
 *
 * Guests forward their invite over WhatsApp, where two separate images mean one
 * of them gets scrolled past. Side by side, the whole invitation is a single
 * thing to read and pass on.
 *
 * The layout and grouping rules are pure so they can be unit-tested; only
 * `combineInvitePages` touches the DOM.
 */

/** Gap between the two pages, as a fraction of one page's width. */
export const SHEET_GAP_RATIO = 0.02;

/**
 * Beyond this, one archive gets too large for the browser to build.
 *
 * Measured against a real photographic invite background: one combined sheet is
 * ~4.9 MB, so 30 guests is a ~147 MB archive and roughly 294 MB peak while JSZip
 * holds both the parts and the finished blob. 50 would be ~489 MB peak — likely
 * survivable, but not on a machine that is also doing anything else.
 */
export const MAX_GUESTS_PER_ARCHIVE = 30;

export interface PageSize {
  width: number;
  height: number;
}

export interface SheetLayout {
  width: number;
  height: number;
  /** Top-left corner for each page, in order. */
  positions: { x: number; y: number }[];
}

/**
 * Lays the pages out in a row with a gap between them.
 *
 * Pages shorter than the tallest are centred rather than stretched — the two
 * invite pages are always the same size today, but a squashed invitation is a
 * much worse failure than a small misalignment if that ever stops being true.
 */
export function computeSheetLayout(
  pages: PageSize[],
  gapRatio: number = SHEET_GAP_RATIO,
): SheetLayout {
  if (pages.length === 0) return { width: 0, height: 0, positions: [] };

  const gap = Math.round(pages[0].width * gapRatio);
  const height = Math.max(...pages.map(p => p.height));

  let x = 0;
  const positions = pages.map((p, i) => {
    const pos = { x, y: Math.round((height - p.height) / 2) };
    x += p.width + (i < pages.length - 1 ? gap : 0);
    return pos;
  });

  return { width: x, height, positions };
}

/** Filesystem-safe archive name fragment — "Groom's Party" → "Grooms_Party". */
export function sanitiseGroupName(tag: string): string {
  const cleaned = tag
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '_');
  return cleaned || 'Untitled';
}

export interface ZipGroup<T> {
  /** Archive name fragment, already sanitised and part-suffixed. */
  label: string;
  guests: T[];
}

/**
 * Splits guests into one archive per tag.
 *
 * Tag groups are uneven, which is the whole risk the split exists to remove: if
 * one tag holds most of the list, that archive is as large as the single one we
 * were avoiding. Anything over `maxPerArchive` is therefore split again into
 * numbered parts. With ordinary tag sizes no part suffix ever appears.
 */
export function groupGuestsForZip<T extends { tag: string | null }>(
  guests: T[],
  maxPerArchive: number = MAX_GUESTS_PER_ARCHIVE,
): ZipGroup<T>[] {
  const byTag = new Map<string, T[]>();
  for (const guest of guests) {
    const key = guest.tag?.trim() || '';
    if (!byTag.has(key)) byTag.set(key, []);
    byTag.get(key)!.push(guest);
  }

  // Tagged groups alphabetically, untagged last — it's the leftovers bucket.
  const keys = [...byTag.keys()].sort((a, b) => {
    if (a === '') return 1;
    if (b === '') return -1;
    return a.localeCompare(b);
  });

  const groups: ZipGroup<T>[] = [];
  for (const key of keys) {
    const members = byTag.get(key)!;
    const base = key ? sanitiseGroupName(key) : 'Untagged';

    if (members.length <= maxPerArchive) {
      groups.push({ label: base, guests: members });
      continue;
    }
    for (let i = 0; i < members.length; i += maxPerArchive) {
      groups.push({
        label: `${base}_part${Math.floor(i / maxPerArchive) + 1}`,
        guests: members.slice(i, i + maxPerArchive),
      });
    }
  }
  return groups;
}

/**
 * Makes each filename unique within an archive.
 *
 * Two guests sharing a name would otherwise overwrite each other inside the ZIP
 * — silently, leaving one of them with no invite at all.
 */
export function uniqueFileName(base: string, used: Set<string>): string {
  let name = base;
  let n = 2;
  while (used.has(name)) name = `${base}_${n++}`;
  used.add(name);
  return name;
}

/**
 * Draws the invite pages side by side and returns one PNG.
 *
 * Browser-only. The caller passes the fetched page images in order.
 */
export async function combineInvitePages(
  pages: Blob[],
  canvas?: HTMLCanvasElement,
): Promise<Blob> {
  const bitmaps = await Promise.all(pages.map(p => createImageBitmap(p)));
  try {
    const layout = computeSheetLayout(bitmaps.map(b => ({ width: b.width, height: b.height })));

    const target = canvas ?? document.createElement('canvas');
    target.width = layout.width;
    target.height = layout.height;

    const ctx = target.getContext('2d');
    if (!ctx) throw new Error('Could not get a 2D canvas context');

    // The gap shows through as white, reading as a separation between two
    // cards rather than a seam in one image.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, layout.width, layout.height);
    bitmaps.forEach((bmp, i) => ctx.drawImage(bmp, layout.positions[i].x, layout.positions[i].y));

    return await new Promise<Blob>((resolve, reject) => {
      target.toBlob(
        blob => (blob ? resolve(blob) : reject(new Error('Canvas produced no image'))),
        'image/png',
      );
    });
  } finally {
    // Decoded bitmaps are ~8 MB each at invite size. Across 180 guests, leaving
    // them to the garbage collector is how the tab runs out of memory.
    for (const bmp of bitmaps) bmp.close();
  }
}
