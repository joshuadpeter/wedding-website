'use client';

import React, { useState, useActionState, useRef } from 'react';
import { addVendor, updateVendor, deleteVendor } from './actions';
import type { VendorActionState } from './actions';
import type { Database } from '@/lib/database.types';
import styles from './vendors.module.css';

type Vendor = Database['public']['Tables']['vendors']['Row'];

const VENDOR_ROLES = [
  'Photographer',
  'Videographer',
  'Caterer',
  'Band/DJ',
  'Florist',
  'Coordinator',
  'Decorator',
  'Baker',
  'Transport',
  'Bartender',
  'Other',
] as const;

const FIELD_TOGGLE_OPTIONS = [
  { key: 'showStaffAttending', label: 'Staff Attending', defaultOn: true },
  { key: 'showMealsNeeded', label: 'Meals Needed', defaultOn: true },
  { key: 'showDietaryRestrictions', label: 'Dietary Restrictions', defaultOn: true },
  { key: 'showArrivalTime', label: 'Arrival Time', defaultOn: true },
  { key: 'showPhone', label: 'Phone', defaultOn: false },
  { key: 'showEmail', label: 'Email', defaultOn: false },
] as const;

/* ── Stats ─────────────────────────────────────────────────── */
function computeVendorStats(vendors: Vendor[]) {
  return {
    total: vendors.length,
    staffAttending: vendors.reduce((s, v) => s + (v.staff_attending || 0), 0),
    mealsNeeded: vendors.reduce((s, v) => s + (v.meals_needed || 0), 0),
    responded: vendors.filter(v => v.rsvp_responded).length,
    pending: vendors.filter(v => !v.rsvp_responded).length,
  };
}

function StatsBar({ stats }: { stats: ReturnType<typeof computeVendorStats> }) {
  return (
    <div className={styles.statsBar}>
      <div className={styles.statCard}>
        <span className={styles.statValue}>{stats.total}</span>
        <span className={styles.statLabel}>Vendors</span>
      </div>
      <div className={styles.statCard}>
        <span className={styles.statValue}>{stats.staffAttending}</span>
        <span className={styles.statLabel}>Staff Attending</span>
      </div>
      <div className={`${styles.statCard} ${styles.statCardAccent}`}>
        <span className={styles.statValue}>{stats.mealsNeeded}</span>
        <span className={styles.statLabel}>Meals Needed</span>
      </div>
      <div className={`${styles.statCard} ${styles.statCardSuccess}`}>
        <span className={styles.statValue}>{stats.responded}</span>
        <span className={styles.statLabel}>Responded</span>
      </div>
      <div className={`${styles.statCard} ${styles.statCardWarn}`}>
        <span className={styles.statValue}>{stats.pending}</span>
        <span className={styles.statLabel}>Pending</span>
      </div>
    </div>
  );
}

/* ── Field Override Toggle ────────────────────────────────── */
function FieldOverrideToggle({
  fieldKey,
  label,
  value,
  onChange,
}: {
  fieldKey: string;
  label: string;
  value: boolean | null;
  onChange: (key: string, val: boolean | null) => void;
}) {
  return (
    <div className={styles.fieldToggle}>
      <span className={styles.fieldToggleLabel}>{label}</span>
      <div className={styles.triToggle}>
        {(['default', 'show', 'hide'] as const).map(opt => (
          <button
            key={opt}
            type="button"
            className={`${styles.triToggleBtn} ${
              (opt === 'default' && value === null) ||
              (opt === 'show' && value === true) ||
              (opt === 'hide' && value === false)
                ? styles.triToggleActive
                : ''
            }`}
            onClick={() =>
              onChange(fieldKey, opt === 'default' ? null : opt === 'show')
            }
          >
            {opt === 'default' ? 'Default' : opt === 'show' ? 'Show' : 'Hide'}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ── Add Vendor Modal ─────────────────────────────────────── */
function AddVendorModal({
  onClose,
  addAction,
}: {
  onClose: () => void;
  addAction: (state: VendorActionState, formData: FormData) => Promise<VendorActionState>;
}) {
  const [state, formAction, isPending] = useActionState(addAction, null);
  const [selectedRole, setSelectedRole] = useState('');
  const [fieldOverrides, setFieldOverrides] = useState<Record<string, boolean | null>>({});

  const handleOverrideChange = (key: string, val: boolean | null) => {
    setFieldOverrides(prev => {
      const next = { ...prev };
      if (val === null) { delete next[key]; } else { next[key] = val; }
      return next;
    });
  };

  if (state?.success) { setTimeout(onClose, 100); }

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h2>Add Vendor</h2>
          <button className={styles.closeButton} onClick={onClose}>✕</button>
        </div>
        <form action={formAction} className={styles.form}>
          <div className={styles.formRow}>
            <div className={styles.inputGroup}>
              <label htmlFor="companyName">Company Name *</label>
              <input type="text" id="companyName" name="companyName" required placeholder="e.g. Capture Photography" />
            </div>
            <div className={styles.inputGroup}>
              <label htmlFor="contactName">Contact Name *</label>
              <input type="text" id="contactName" name="contactName" required placeholder="e.g. John Smith" />
            </div>
          </div>
          <div className={styles.formRow}>
            <div className={styles.inputGroup}>
              <label htmlFor="role">Role *</label>
              <select id="role" name="role" required value={selectedRole} onChange={e => setSelectedRole(e.target.value)}>
                <option value="">Select role…</option>
                {VENDOR_ROLES.map(r => (<option key={r} value={r}>{r}</option>))}
              </select>
            </div>
            {selectedRole === 'Other' && (
              <div className={styles.inputGroup}>
                <label htmlFor="customRole">Custom Role *</label>
                <input type="text" id="customRole" name="customRole" required placeholder="e.g. Sound Engineer" />
              </div>
            )}
          </div>
          <div className={styles.formRow}>
            <div className={styles.inputGroup}>
              <label htmlFor="email">Email</label>
              <input type="email" id="email" name="email" placeholder="vendor@example.com" />
            </div>
            <div className={styles.inputGroup}>
              <label htmlFor="phone">Phone</label>
              <input type="tel" id="phone" name="phone" placeholder="+1 (555) 123-4567" />
            </div>
          </div>
          <div className={styles.inputGroup} style={{ marginBottom: '1rem' }}>
            <label htmlFor="notes">Admin Notes</label>
            <textarea id="notes" name="notes" rows={2} placeholder="Internal notes…" />
          </div>

          <div className={styles.fieldOverridesSection}>
            <h3>Form Field Overrides</h3>
            <p className={styles.fieldOverridesHint}>Override which fields this vendor sees on their RSVP form. &quot;Default&quot; uses the global setting.</p>
            {FIELD_TOGGLE_OPTIONS.map(opt => (
              <FieldOverrideToggle key={opt.key} fieldKey={opt.key} label={opt.label} value={fieldOverrides[opt.key] ?? null} onChange={handleOverrideChange} />
            ))}
          </div>

          <input type="hidden" name="fieldOverrides" value={Object.keys(fieldOverrides).length > 0 ? JSON.stringify(fieldOverrides) : ''} />
          {state?.error && <p className={styles.error}>{state.error}</p>}

          <div className={styles.modalActions}>
            <button type="button" className={styles.cancelButton} onClick={onClose}>Cancel</button>
            <button type="submit" className={styles.submitButton} disabled={isPending}>{isPending ? 'Adding…' : 'Add Vendor'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Edit Vendor Modal ────────────────────────────────────── */
function EditVendorModal({
  vendor,
  onClose,
  onSave,
}: {
  vendor: Vendor;
  onClose: () => void;
  onSave: (id: string, data: Parameters<typeof updateVendor>[1]) => void;
}) {
  const [companyName, setCompanyName] = useState(vendor.company_name);
  const [contactName, setContactName] = useState(vendor.contact_name);
  const [role, setRole] = useState(
    VENDOR_ROLES.includes(vendor.role as typeof VENDOR_ROLES[number]) ? vendor.role : 'Other'
  );
  const [customRole, setCustomRole] = useState(
    VENDOR_ROLES.includes(vendor.role as typeof VENDOR_ROLES[number]) ? '' : vendor.role
  );
  const [email, setEmail] = useState(vendor.email || '');
  const [phone, setPhone] = useState(vendor.phone || '');
  const [notes, setNotes] = useState(vendor.notes || '');
  const [staffAttending, setStaffAttending] = useState(vendor.staff_attending || 0);
  const [mealsNeeded, setMealsNeeded] = useState(vendor.meals_needed || 0);
  const [dietary, setDietary] = useState(vendor.dietary_restrictions || '');
  const [arrivalTime, setArrivalTime] = useState(vendor.arrival_time || '');
  const [rsvpResponded, setRsvpResponded] = useState(vendor.rsvp_responded ?? false);
  const [fieldOverrides, setFieldOverrides] = useState<Record<string, boolean | null>>(
    (vendor.field_overrides as Record<string, boolean | null>) || {}
  );

  const handleOverrideChange = (key: string, val: boolean | null) => {
    setFieldOverrides(prev => {
      const next = { ...prev };
      if (val === null) { delete next[key]; } else { next[key] = val; }
      return next;
    });
  };

  const handleSave = () => {
    const finalRole = role === 'Other' && customRole ? customRole.trim() : role;
    const cleanOverrides = Object.fromEntries(
      Object.entries(fieldOverrides).filter(([, v]) => v !== null)
    ) as Record<string, boolean>;
    onSave(vendor.id, {
      companyName,
      contactName,
      role: finalRole,
      email,
      phone,
      notes,
      staffAttending,
      mealsNeeded,
      dietaryRestrictions: dietary,
      arrivalTime,
      fieldOverrides: Object.keys(cleanOverrides).length > 0 ? cleanOverrides : null,
      rsvpResponded,
    });
    onClose();
  };

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h2>Edit Vendor</h2>
          <button className={styles.closeButton} onClick={onClose}>✕</button>
        </div>
        <div className={styles.form}>
          <div className={styles.formRow}>
            <div className={styles.inputGroup}>
              <label>Company Name</label>
              <input value={companyName} onChange={e => setCompanyName(e.target.value)} />
            </div>
            <div className={styles.inputGroup}>
              <label>Contact Name</label>
              <input value={contactName} onChange={e => setContactName(e.target.value)} />
            </div>
          </div>
          <div className={styles.formRow}>
            <div className={styles.inputGroup}>
              <label>Role</label>
              <select value={role} onChange={e => setRole(e.target.value)}>
                {VENDOR_ROLES.map(r => (<option key={r} value={r}>{r}</option>))}
              </select>
            </div>
            {role === 'Other' && (
              <div className={styles.inputGroup}>
                <label>Custom Role</label>
                <input value={customRole} onChange={e => setCustomRole(e.target.value)} />
              </div>
            )}
          </div>
          <div className={styles.formRow}>
            <div className={styles.inputGroup}>
              <label>Email</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} />
            </div>
            <div className={styles.inputGroup}>
              <label>Phone</label>
              <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} />
            </div>
          </div>
          <div className={styles.formRow}>
            <div className={styles.inputGroup}>
              <label>Response Status</label>
              <select value={rsvpResponded ? 'responded' : 'pending'} onChange={e => setRsvpResponded(e.target.value === 'responded')}>
                <option value="pending">Pending (not responded)</option>
                <option value="responded">Responded</option>
              </select>
            </div>
          </div>
          <div className={styles.formRow}>
            <div className={styles.inputGroup}>
              <label>Staff Attending</label>
              <input type="number" min={0} value={staffAttending} onChange={e => setStaffAttending(+e.target.value)} />
            </div>
            <div className={styles.inputGroup}>
              <label>Meals Needed</label>
              <input type="number" min={0} value={mealsNeeded} onChange={e => setMealsNeeded(+e.target.value)} />
            </div>
          </div>
          <div className={styles.formRow}>
            <div className={styles.inputGroup}>
              <label>Dietary Restrictions</label>
              <input value={dietary} onChange={e => setDietary(e.target.value)} />
            </div>
            <div className={styles.inputGroup}>
              <label>Arrival Time</label>
              <input value={arrivalTime} onChange={e => setArrivalTime(e.target.value)} placeholder="e.g. 10:00 AM" />
            </div>
          </div>
          <div className={styles.inputGroup} style={{ marginBottom: '1rem' }}>
            <label>Admin Notes</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} />
          </div>

          <div className={styles.fieldOverridesSection}>
            <h3>Form Field Overrides</h3>
            {FIELD_TOGGLE_OPTIONS.map(opt => (
              <FieldOverrideToggle key={opt.key} fieldKey={opt.key} label={opt.label} value={fieldOverrides[opt.key] ?? null} onChange={handleOverrideChange} />
            ))}
          </div>

          <div className={styles.modalActions}>
            <button className={styles.cancelButton} onClick={onClose}>Cancel</button>
            <button className={styles.submitButton} onClick={handleSave}>Save Changes</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Main VendorManager ───────────────────────────────────── */
export default function VendorManager({
  initialVendors,
  baseUrl,
  weddingDetails,
}: {
  initialVendors: Vendor[];
  baseUrl: string;
  weddingDetails: { partner1: string; partner2: string; weddingDate: string };
}) {
  const [vendors, setVendors] = useState(initialVendors);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);
  const [search, setSearch] = useState('');
  const [filterRole, setFilterRole] = useState('all');
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const stats = computeVendorStats(vendors);
  const uniqueRoles = Array.from(new Set(vendors.map(v => v.role))).sort();

  const filtered = vendors.filter(v => {
    const matchesSearch =
      v.company_name.toLowerCase().includes(search.toLowerCase()) ||
      v.contact_name.toLowerCase().includes(search.toLowerCase());
    const matchesRole = filterRole === 'all' || v.role === filterRole;
    return matchesSearch && matchesRole;
  });

  const toggleRow = (id: string) => {
    setExpandedRows(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleCopy = (vendor: Vendor) => {
    const url = `${baseUrl}/vendor-rsvp/${vendor.invite_token}`;
    navigator.clipboard.writeText(url);
    setCopiedId(vendor.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteVendor(id);
      setVendors(prev => prev.filter(v => v.id !== id));
      setConfirmDeleteId(null);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Delete failed');
    }
  };

  const handleUpdate = async (id: string, data: Parameters<typeof updateVendor>[1]) => {
    const result = await updateVendor(id, data);
    if (result?.error) {
      alert(result.error);
    } else {
      setVendors(prev =>
        prev.map(v =>
          v.id === id
            ? {
                ...v,
                company_name: data.companyName,
                contact_name: data.contactName,
                role: data.role,
                email: data.email || null,
                phone: data.phone || null,
                notes: data.notes || null,
                staff_attending: data.staffAttending ?? v.staff_attending,
                meals_needed: data.mealsNeeded ?? v.meals_needed,
                dietary_restrictions: data.dietaryRestrictions || null,
                arrival_time: data.arrivalTime || null,
                field_overrides: data.fieldOverrides || null,
                rsvp_responded: data.rsvpResponded ?? v.rsvp_responded,
                rsvp_responded_at:
                  data.rsvpResponded === false
                    ? null
                    : data.rsvpResponded && !v.rsvp_responded_at
                      ? new Date().toISOString()
                      : v.rsvp_responded_at,
              }
            : v
        )
      );
    }
  };

  const [pdfProgress, setPdfProgress] = useState<string | null>(null);

  const handlePrintRunSheet = async () => {
    setPdfProgress('Building PDF…');
    try {
      const { PDFDocument, rgb, StandardFonts } = await import('pdf-lib');
      const fontkit = (await import('@pdf-lib/fontkit')).default;
      const pdf = await PDFDocument.create();
      pdf.registerFontkit(fontkit);
      const helvetica = await pdf.embedFont(StandardFonts.Helvetica);
      const helveticaBold = await pdf.embedFont(StandardFonts.HelveticaBold);

      // Embed calligraphy font for couple names. Served from our own /public
      // (same-origin) rather than fetched from Google Fonts, so it works offline
      // and isn't blocked by the site's Content-Security-Policy.
      let calligraphyFont = helveticaBold; // fallback
      try {
        const fontBytes = await fetch('/fonts/GreatVibes-Regular.ttf').then(r => r.arrayBuffer());
        calligraphyFont = await pdf.embedFont(fontBytes);
      } catch {
        // Use bold Helvetica as fallback
      }

      const W = 612; // letter width in points
      const H = 792; // letter height in points
      const margin = 54;
      const contentW = W - margin * 2;
      let page = pdf.addPage([W, H]);
      let y = H - margin;
      let pageNum = 1;

      const gray = rgb(0.45, 0.45, 0.45);
      const lightGray = rgb(0.78, 0.78, 0.78);
      const accent = rgb(0.33, 0.42, 0.38);
      const dark = rgb(0.1, 0.1, 0.1);
      const green = rgb(0.09, 0.39, 0.2);
      const cardBg = rgb(0.975, 0.975, 0.98);
      const divider = rgb(0.88, 0.88, 0.88);

      // Helper: draw page footer
      const drawFooter = () => {
        const footY = margin - 20;
        page.drawLine({ start: { x: margin, y: footY + 10 }, end: { x: W - margin, y: footY + 10 }, thickness: 0.5, color: divider });
        const dateStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
        page.drawText(`Generated: ${dateStr}`, { x: margin, y: footY, size: 7, font: helvetica, color: lightGray });
        const pgText = `Page ${pageNum}`;
        const pgW = helvetica.widthOfTextAtSize(pgText, 7);
        page.drawText(pgText, { x: W - margin - pgW, y: footY, size: 7, font: helvetica, color: lightGray });
      };

      // Draw footer on first page
      drawFooter();

      // Helper: check if we need a new page
      const ensureSpace = (needed: number) => {
        if (y - needed < margin + 10) {
          page = pdf.addPage([W, H]);
          y = H - margin;
          pageNum++;
          drawFooter();
        }
      };

      // Helper: draw centered text
      const drawCentered = (text: string, font: typeof helvetica, size: number, color = dark) => {
        const tw = font.widthOfTextAtSize(text, size);
        page.drawText(text, { x: (W - tw) / 2, y, size, font, color });
        y -= size + 4;
      };

      // Helper: draw left-aligned text with wrapping
      const drawText = (text: string, font: typeof helvetica, size: number, color = dark, xOffset = 0) => {
        const maxW = contentW - xOffset;
        const words = text.split(' ');
        let line = '';
        for (const word of words) {
          const test = line ? `${line} ${word}` : word;
          if (font.widthOfTextAtSize(test, size) > maxW && line) {
            ensureSpace(size + 4);
            page.drawText(line, { x: margin + xOffset, y, size, font, color });
            y -= size + 4;
            line = word;
          } else {
            line = test;
          }
        }
        if (line) {
          ensureSpace(size + 4);
          page.drawText(line, { x: margin + xOffset, y, size, font, color });
          y -= size + 4;
        }
      };

      // ── Letterhead ──
      // Top accent stripe
      page.drawRectangle({ x: 0, y: H - 8, width: W, height: 8, color: accent });

      // Couple names - calligraphy style
      const coupleNames = `${weddingDetails.partner1} & ${weddingDetails.partner2}`;
      const coupleW = calligraphyFont.widthOfTextAtSize(coupleNames, 32);
      page.drawText(coupleNames, { x: (W - coupleW) / 2, y, size: 32, font: calligraphyFont, color: dark });
      y -= 38;

      // Wedding date on its own line
      const dateW = helvetica.widthOfTextAtSize(weddingDetails.weddingDate, 11);
      page.drawText(weddingDetails.weddingDate, { x: (W - dateW) / 2, y, size: 11, font: helvetica, color: gray });
      y -= 20;

      // Decorative thin-thick-thin divider
      page.drawLine({ start: { x: margin + 60, y }, end: { x: W - margin - 60, y }, thickness: 0.5, color: lightGray });
      y -= 4;
      page.drawLine({ start: { x: margin + 100, y }, end: { x: W - margin - 100, y }, thickness: 1.5, color: accent });
      y -= 4;
      page.drawLine({ start: { x: margin + 60, y }, end: { x: W - margin - 60, y }, thickness: 0.5, color: lightGray });
      y -= 16;

      // Document title
      const titleText = 'VENDOR RUN-SHEET';
      const titleW = helveticaBold.widthOfTextAtSize(titleText, 12);
      page.drawText(titleText, { x: (W - titleW) / 2, y, size: 12, font: helveticaBold, color: accent });
      y -= 22;

      // ── Summary Cards ──
      const summaryItems = [
        { label: 'TOTAL VENDORS', val: `${stats.total}` },
        { label: 'STAFF ON-SITE', val: `${stats.staffAttending}` },
        { label: 'MEALS NEEDED', val: `${stats.mealsNeeded}` },
        { label: 'RESPONDED', val: `${stats.responded}/${stats.total}` },
      ];
      const colW = contentW / summaryItems.length;
      const summaryH = 48;
      page.drawRectangle({ x: margin, y: y - summaryH + 6, width: contentW, height: summaryH, color: cardBg, borderColor: divider, borderWidth: 0.5 });
      for (let i = 0; i < summaryItems.length; i++) {
        const cx = margin + colW * i + colW / 2;
        // Value
        const valW = helveticaBold.widthOfTextAtSize(summaryItems[i].val, 18);
        page.drawText(summaryItems[i].val, { x: cx - valW / 2, y: y - 16, size: 18, font: helveticaBold, color: dark });
        // Label
        const lblW = helvetica.widthOfTextAtSize(summaryItems[i].label, 6.5);
        page.drawText(summaryItems[i].label, { x: cx - lblW / 2, y: y - 30, size: 6.5, font: helvetica, color: gray });
        // Vertical separator (except last)
        if (i < summaryItems.length - 1) {
          const sepX = margin + colW * (i + 1);
          page.drawLine({ start: { x: sepX, y: y - summaryH + 16 }, end: { x: sepX, y: y - 4 }, thickness: 0.5, color: divider });
        }
      }
      y -= summaryH + 14;

      // ── Meals Callout ──
      const mealsText = `Total Vendor Meals Required: ${stats.mealsNeeded}`;
      const mealsW = helveticaBold.widthOfTextAtSize(mealsText, 11);
      const calloutH = 28;
      page.drawRectangle({ x: margin, y: y - calloutH + 8, width: contentW, height: calloutH, color: rgb(0.94, 0.99, 0.96), borderColor: rgb(0.73, 0.97, 0.83), borderWidth: 0.5 });
      page.drawText(mealsText, { x: (W - mealsW) / 2, y: y - 10, size: 11, font: helveticaBold, color: green });
      y -= calloutH + 18;

      // ── Vendor Groups by Role ──
      const byRole: Record<string, Vendor[]> = {};
      for (const v of vendors) { (byRole[v.role] ??= []).push(v); }

      for (const [role, vs] of Object.entries(byRole).sort(([a], [b]) => a.localeCompare(b))) {
        ensureSpace(70);

        // Role header with background
        const roleLabel = `${role.toUpperCase()}  (${vs.length} vendor${vs.length !== 1 ? 's' : ''})`;
        page.drawRectangle({ x: margin, y: y - 8, width: contentW, height: 22, color: rgb(0.94, 0.96, 0.95) });
        page.drawText(roleLabel, { x: margin + 10, y: y - 2, size: 9, font: helveticaBold, color: accent });
        y -= 22;
        y -= 10;

        for (let vi = 0; vi < vs.length; vi++) {
          const v = vs[vi];
          ensureSpace(75);

          // Vendor card background
          const cardStartY = y + 6;
          let cardContentH = 0;
          const cardX = margin + 6;
          const cardW = contentW - 12;

          // Company name (large)
          const companySize = 12;
          page.drawText(v.company_name, { x: cardX + 10, y: y - 4, size: companySize, font: helveticaBold, color: dark });
          // Status badge on right
          const statusText = v.rsvp_responded ? 'Responded' : 'Pending';
          const statusColor = v.rsvp_responded ? green : rgb(0.6, 0.55, 0.2);
          const statusW = helvetica.widthOfTextAtSize(statusText, 7.5);
          page.drawText(statusText, { x: W - margin - 16 - statusW, y: y - 3, size: 7.5, font: helveticaBold, color: statusColor });
          y -= companySize + 8;
          cardContentH += companySize + 8;

          // Contact info
          let contactLine = `Contact: ${v.contact_name}`;
          if (v.phone) contactLine += `  |  ${v.phone}`;
          if (v.email) contactLine += `  |  ${v.email}`;
          page.drawText(contactLine, { x: cardX + 10, y, size: 8, font: helvetica, color: gray });
          y -= 12;
          cardContentH += 12;

          // Details in a structured row
          y -= 2;
          const detailIndent = cardX + 10;
          let detailX = detailIndent;

          const drawDetail = (label: string, value: string) => {
            const labelText = `${label}: `;
            page.drawText(labelText, { x: detailX, y, size: 8, font: helveticaBold, color: gray });
            detailX += helveticaBold.widthOfTextAtSize(labelText, 8);
            page.drawText(value, { x: detailX, y, size: 8, font: helvetica, color: dark });
            detailX += helvetica.widthOfTextAtSize(value, 8) + 20;
          };

          drawDetail('Staff', `${v.staff_attending}`);
          drawDetail('Meals', `${v.meals_needed}`);
          if (v.arrival_time) drawDetail('Arrival', v.arrival_time);
          y -= 12;
          cardContentH += 14;

          // Dietary restrictions (own line if present)
          if (v.dietary_restrictions) {
            page.drawText('Dietary: ', { x: detailIndent, y, size: 8, font: helveticaBold, color: gray });
            const dLabelW = helveticaBold.widthOfTextAtSize('Dietary: ', 8);
            page.drawText(v.dietary_restrictions, { x: detailIndent + dLabelW, y, size: 8, font: helvetica, color: dark });
            y -= 12;
            cardContentH += 12;
          }

          // Notes (own line if present)
          if (v.notes) {
            page.drawText('Notes: ', { x: detailIndent, y, size: 8, font: helveticaBold, color: gray });
            const nLabelW = helveticaBold.widthOfTextAtSize('Notes: ', 8);
            // Wrap notes text
            const noteMaxW = cardW - 20 - nLabelW;
            const noteWords = v.notes.split(' ');
            let noteLine = '';
            let firstNoteLine = true;
            for (const word of noteWords) {
              const test = noteLine ? `${noteLine} ${word}` : word;
              if (helvetica.widthOfTextAtSize(test, 8) > noteMaxW && noteLine) {
                page.drawText(noteLine, { x: detailIndent + (firstNoteLine ? nLabelW : 0), y, size: 8, font: helvetica, color: dark });
                y -= 11;
                cardContentH += 11;
                noteLine = word;
                firstNoteLine = false;
              } else {
                noteLine = test;
              }
            }
            if (noteLine) {
              page.drawText(noteLine, { x: detailIndent + (firstNoteLine ? nLabelW : 0), y, size: 8, font: helvetica, color: dark });
              y -= 11;
              cardContentH += 11;
            }
          }

          // Draw card background (behind everything)
          page.drawRectangle({
            x: cardX, y: y - 2, width: cardW, height: cardContentH + 12,
            color: cardBg, borderColor: divider, borderWidth: 0.5,
            opacity: 0.5,
          });

          y -= 10; // gap between vendor cards

          // Separator between vendors (not after last)
          if (vi < vs.length - 1) {
            page.drawLine({ start: { x: cardX + 10, y: y + 4 }, end: { x: W - margin - 16, y: y + 4 }, thickness: 0.3, color: divider });
            y -= 4;
          }
        }
        y -= 14; // gap between role groups
      }

      // ── Final Footer Divider ──
      ensureSpace(20);
      page.drawLine({ start: { x: margin, y }, end: { x: W - margin, y }, thickness: 1, color: accent });
      y -= 14;
      const endText = 'End of Vendor Run-Sheet';
      const endW = helvetica.widthOfTextAtSize(endText, 8);
      page.drawText(endText, { x: (W - endW) / 2, y, size: 8, font: helvetica, color: lightGray });

      // ── Save & download ──
      const pdfBytes = await pdf.save();
      const blob = new Blob([pdfBytes as unknown as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vendor-run-sheet_${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setPdfProgress(null);
    } catch (err: unknown) {
      alert(`PDF generation failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
      setPdfProgress(null);
    }
  };

  return (
    <div>
      <StatsBar stats={stats} />

      {/* Toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.toolbarLeft}>
          <input className={styles.searchInput} type="text" placeholder="Search vendors…" value={search} onChange={e => setSearch(e.target.value)} />
          <select className={styles.filterSelect} value={filterRole} onChange={e => setFilterRole(e.target.value)}>
            <option value="all">All Roles</option>
            {uniqueRoles.map(r => (<option key={r} value={r}>{r}</option>))}
          </select>
        </div>
        <div className={styles.toolbarRight}>
          <button className={styles.exportButton} onClick={handlePrintRunSheet} disabled={!!pdfProgress} title="Download coordinator run-sheet as PDF">
            {pdfProgress || '📄 Run-Sheet'}
          </button>
          <button className={styles.addButton} onClick={() => setShowAddModal(true)}>+ Add Vendor</button>
        </div>
      </div>

      {/* Vendor Table */}
      <div className={styles.tableContainer}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th style={{ width: '2rem' }}></th>
              <th>Company</th>
              <th>Role</th>
              <th>Staff</th>
              <th>Meals</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className={styles.emptyState}>
                  {vendors.length === 0 ? 'No vendors yet. Click "+ Add Vendor" to get started.' : 'No vendors match your search.'}
                </td>
              </tr>
            ) : (
              filtered.map(vendor => (
                <React.Fragment key={vendor.id}>
                  <tr>
                    <td>
                      <button className={styles.expandBtn} onClick={() => toggleRow(vendor.id)} aria-label={expandedRows.has(vendor.id) ? 'Collapse' : 'Expand'}>
                        {expandedRows.has(vendor.id) ? '▾' : '▸'}
                      </button>
                    </td>
                    <td>
                      <div className={styles.guestName}>{vendor.company_name}</div>
                      <div className={styles.guestEmail}>{vendor.contact_name}{vendor.email ? ` · ${vendor.email}` : ''}</div>
                    </td>
                    <td><span className={styles.tagBadge}>{vendor.role}</span></td>
                    <td>{vendor.staff_attending}</td>
                    <td>{vendor.meals_needed}</td>
                    <td>
                      <span className={`${styles.statusBadge} ${vendor.rsvp_responded ? styles.statusattending : styles.statuspending}`}>
                        {vendor.rsvp_responded ? 'Responded' : 'Pending'}
                      </span>
                    </td>
                    <td>
                      <div className={styles.actions}>
                        <button className={styles.qrButton} onClick={() => handleCopy(vendor)}>
                          {copiedId === vendor.id ? '✓ Copied' : '🔗 Link'}
                        </button>
                        <button className={styles.editButton} onClick={() => setEditingVendor(vendor)}>✏️ Edit</button>
                        {confirmDeleteId === vendor.id ? (
                          <div className={styles.confirmDelete}>
                            <span className={styles.confirmDeleteText}>Sure?</span>
                            <button className={styles.confirmYesBtn} onClick={() => handleDelete(vendor.id)}>Yes</button>
                            <button className={styles.confirmNoBtn} onClick={() => setConfirmDeleteId(null)}>No</button>
                          </div>
                        ) : (
                          <button className={styles.deleteButton} onClick={() => setConfirmDeleteId(vendor.id)}>🗑</button>
                        )}
                      </div>
                    </td>
                  </tr>

                  {/* Expanded Detail Row */}
                  {expandedRows.has(vendor.id) && (
                    <tr className={styles.memberSubRow}>
                      <td colSpan={7}>
                        <div className={styles.memberSubCell}>
                          <div className={styles.detailGrid}>
                            {vendor.phone && (
                              <div className={styles.detailItem}>
                                <span className={styles.detailLabel}>Phone</span>
                                <a href={`tel:${vendor.phone}`}>{vendor.phone}</a>
                              </div>
                            )}
                            {vendor.email && (
                              <div className={styles.detailItem}>
                                <span className={styles.detailLabel}>Email</span>
                                <a href={`mailto:${vendor.email}`}>{vendor.email}</a>
                              </div>
                            )}
                            {vendor.dietary_restrictions && (
                              <div className={styles.detailItem}>
                                <span className={styles.detailLabel}>Dietary</span>
                                <span>{vendor.dietary_restrictions}</span>
                              </div>
                            )}
                            {vendor.arrival_time && (
                              <div className={styles.detailItem}>
                                <span className={styles.detailLabel}>Arrival</span>
                                <span>{vendor.arrival_time}</span>
                              </div>
                            )}
                            {vendor.notes && (
                              <div className={styles.detailItem} style={{ gridColumn: '1 / -1' }}>
                                <span className={styles.detailLabel}>Notes</span>
                                <span>{vendor.notes}</span>
                              </div>
                            )}
                          </div>
                          <div className={styles.vendorLink}>
                            <label>Vendor RSVP Link</label>
                            <div className={styles.linkRow}>
                              <input readOnly value={`${baseUrl}/vendor-rsvp/${vendor.invite_token}`} className={styles.linkInput} />
                              <button className={styles.copyBtn} onClick={() => handleCopy(vendor)} type="button">
                                {copiedId === vendor.id ? '✓ Copied' : 'Copy'}
                              </button>
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modals */}
      {showAddModal && <AddVendorModal onClose={() => setShowAddModal(false)} addAction={addVendor} />}
      {editingVendor && <EditVendorModal vendor={editingVendor} onClose={() => setEditingVendor(null)} onSave={handleUpdate} />}
    </div>
  );
}
