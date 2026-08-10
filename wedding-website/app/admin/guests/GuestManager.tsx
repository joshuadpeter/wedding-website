'use client';

import React, { useState, useRef, useEffect, useActionState } from 'react';
import { addGuest, deleteGuest, importGuests, setInviteSent, type MemberInput } from './actions';
import { assignSeat, unassignSeat } from '../seating/actions';
import { validateGuestImport, toImportPayload, buildImportTemplateCsv, type ImportValidation } from '@/lib/guest-import';
import { buildGuestExportRows, buildFullGuestExportRows } from '@/lib/guest-export';
import { downloadTextFile, downloadBlob } from '@/lib/browser-download';
import { combineInvitePages, groupGuestsForZip, uniqueFileName } from '@/lib/invite-export';
import { useGuestFilters } from './hooks/useGuestFilters';
import { useGuestSort } from './hooks/useGuestSort';
import { useBulkSelection } from './hooks/useBulkSelection';
import { computeGuestStats, StatsBar } from '../StatsBar';
import styles from './guests.module.css';
import MemberEditor from './components/MemberEditor';
import MemberSubRow from './components/MemberSubRow';
import SortableHeader from './components/SortableHeader';
import EditGuestModal from './components/EditGuestModal';
import type { GuestRow, GuestWithMembers, SeatTable, SeatAssignFn } from './types';

// ─── Main Component ────────────────────────────────────────────────────────────
export default function GuestManager({
  initialGuests,
  baseUrl,
  seatingTables = [],
  initialSeating = {},
}: {
  initialGuests: GuestWithMembers[];
  baseUrl: string;
  seatingTables?: SeatTable[];
  initialSeating?: Record<string, string>;
}) {
  const [guests, setGuests] = useState(initialGuests);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingGuest, setEditingGuest] = useState<GuestWithMembers | null>(null);
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [selectedGuestForQR, setSelectedGuestForQR] = useState<GuestRow | null>(null);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  // CSV import preview — non-null while the confirmation modal is open.
  const [importPreview, setImportPreview] = useState<ImportValidation | null>(null);

  // Seating (Phase 8): personKey ("guest:<id>" | "member:<id>") → table_id.
  const [seating, setSeating] = useState<Record<string, string>>(initialSeating);
  const tableName = (id: string | undefined) => seatingTables.find(t => t.id === id)?.name;

  // Assign/unassign a person, optimistic with revert-on-error. Persists via the
  // shared seating server actions (same table used by the seating board).
  const handleAssignSeat: SeatAssignFn = async (personType, personId, tableId) => {
    const key = `${personType}:${personId}`;
    const prev = seating[key];
    setSeating(s => {
      const next = { ...s };
      if (tableId) next[key] = tableId; else delete next[key];
      return next;
    });
    const res = tableId
      ? await assignSeat(personType, personId, tableId)
      : await unassignSeat(personType, personId);
    if (res?.error) {
      setSeating(s => {
        const next = { ...s };
        if (prev) next[key] = prev; else delete next[key];
        return next;
      });
      alert(res.error);
    }
  };

  // Party-level seating summary for a guest row: the distinct table names for the
  // primary guest + their members. Returns null when nobody in the party is seated.
  const seatingSummary = (guest: GuestWithMembers): string | null => {
    const ids = [`guest:${guest.id}`, ...guest.guest_members.map(m => `member:${m.id}`)];
    const names = Array.from(new Set(
      ids.map(k => tableName(seating[k])).filter(Boolean) as string[]
    )).sort();
    return names.length ? names.join(', ') : null;
  };

  // Invite preview state
  const [selectedGuestForInvite, setSelectedGuestForInvite] = useState<GuestWithMembers | null>(null);
  const [invitePage, setInvitePage] = useState<1 | 2>(1);
  const [inviteDownloading, setInviteDownloading] = useState(false);

  // Phase 4b: Multi-selection
  const selection = useBulkSelection();
  const { selectedIds } = selection;
  const [bulkDeleteProgress, setBulkDeleteProgress] = useState<string | null>(null);

  // Phase 4c/4d: ZIP / PDF progress
  const [zipProgress, setZipProgress] = useState<string | null>(null);
  const [pdfProgress, setPdfProgress] = useState<string | null>(null);

  // Phase 5a: Search & Filter
  const {
    filters, filteredGuests, tags: uniqueTags, isFiltered: hasActiveFilters, reset: resetFilters,
    setSearch, setStatus, setCeremony, setPrinted, setTag,
  } = useGuestFilters(guests);

  // Sorting runs on the filtered rows, so it reorders what's on screen without
  // changing which guests a bulk action would touch.
  const { sort, sortedGuests, toggle: toggleSort } = useGuestSort(filteredGuests);

  // Phase 5b: View toggle (persisted)
  // Compact by default. Same post-mount restore as the sort above: reading
  // localStorage during the first render changes which columns exist and so
  // makes the client disagree with the server-rendered HTML.
  const [compactView, setCompactView] = useState(true);
  useEffect(() => {
    // Checked against 'expanded' rather than 'compact' so an admin who has
    // explicitly chosen the roomier view keeps it; only the absence of a stored
    // preference falls through to the default.
    if (localStorage.getItem('guestTableView') === 'expanded') setCompactView(false);
  }, []);
  const toggleView = (compact: boolean) => {
    setCompactView(compact);
    localStorage.setItem('guestTableView', compact ? 'compact' : 'expanded');
  };

  // Add modal member state
  const [addPartySize, setAddPartySize] = useState(1);
  const [addMembers, setAddMembers] = useState<MemberInput[]>([]);

  const [addState, formAction, isPending] = useActionState(addGuest, null);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setGuests(initialGuests);
    if (addState?.success) {
      setShowAddModal(false);
      setAddPartySize(1);
      setAddMembers([]);
    }
  }, [initialGuests, addState]);

  const handleAddPartySizeChange = (newSize: number) => {
    setAddPartySize(newSize);
    const slots = newSize - 1;
    if (slots <= 0) {
      setAddMembers([]);
    } else if (addMembers.length < slots) {
      const toAdd = slots - addMembers.length;
      setAddMembers([...addMembers, ...Array.from({ length: toAdd }, () => ({ firstName: '', lastName: '', dietaryRestrictions: '' }))]);
    } else if (addMembers.length > slots) {
      setAddMembers(addMembers.slice(0, slots));
    }
  };

  const toggleRow = (id: string) => {
    setExpandedRows(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Optimistic, like handleAssignSeat above: a checkbox has to feel instant, and
  // the server is the source of truth only if it disagrees.
  const handleInviteSent = async (guest: GuestWithMembers, sent: boolean) => {
    const prev = guest.invite_sent_at;
    const next = sent ? new Date().toISOString() : null;
    setGuests(gs => gs.map(g => (g.id === guest.id ? { ...g, invite_sent_at: next } : g)));

    const res = await setInviteSent(guest.id, sent);
    if (res?.error) {
      setGuests(gs => gs.map(g => (g.id === guest.id ? { ...g, invite_sent_at: prev } : g)));
      alert(res.error);
    }
  };

  const exportCsv = async () => {
    const { default: Papa } = await import('papaparse');
    const rows = buildGuestExportRows(guests, {
      baseUrl,
      tableFor: g => seatingSummary(g as GuestWithMembers),
    });
    downloadTextFile(Papa.unparse(rows), 'wedding_guest_list.csv');
  };

  /** The table a single person sits at, by seat assignment rather than party. */
  const tableForPerson = (kind: 'guest' | 'member', id: string): string | null =>
    tableName(seating[`${kind}:${id}`]) || null;

  const exportFullCsv = async () => {
    const { default: Papa } = await import('papaparse');
    const rows = buildFullGuestExportRows(guests, { baseUrl, tableFor: tableForPerson });
    downloadTextFile(Papa.unparse(rows), 'wedding_guest_list_full.csv');
  };

  const downloadTemplate = () => {
    downloadTextFile(buildImportTemplateCsv(), 'guest_import_template.csv');
  };

  // Parse + validate the file, then show a preview. Nothing is written until
  // the admin confirms in the modal.
  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImporting(true);
    try {
      const { default: Papa } = await import('papaparse');
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          const existingNames = new Set(
            guests.map(g => `${g.first_name} ${g.last_name}`.trim().toLowerCase())
          );
          const existingTables = new Set(seatingTables.map(t => t.name.toLowerCase()));
          const validation = validateGuestImport(
            results.data as Record<string, unknown>[],
            existingNames,
            existingTables,
          );
          setIsImporting(false);
          e.target.value = '';

          if (validation.total === 0) {
            alert("That file has no data rows. Make sure it has 'first_name' and 'last_name' columns (or download the template).");
            return;
          }
          setImportPreview(validation);
        },
        error: (error) => {
          alert(`Failed to parse CSV: ${error.message}`);
          setIsImporting(false);
          e.target.value = '';
        }
      });
    } catch (err: any) {
      alert(`Unexpected error: ${err.message}`);
      setIsImporting(false);
      e.target.value = '';
    }
  };

  // Confirmed from the preview modal — imports the valid rows only.
  const confirmImport = async () => {
    if (!importPreview) return;
    const payload = toImportPayload(importPreview);
    if (payload.length === 0) return;
    setIsImporting(true);
    try {
      const res = await importGuests(payload);
      if (res?.error) {
        alert(res.error);
      } else {
        alert(`Successfully imported ${(res as any).importedCount ?? payload.length} guest(s)!`);
        setImportPreview(null);
      }
    } catch (err: any) {
      alert(`Error importing guests: ${err.message}`);
    } finally {
      setIsImporting(false);
    }
  };

  const generateQRCode = async (guest: GuestRow) => {
    try {
      const QRCode = await import('qrcode');
      const url = `${baseUrl}/rsvp/${guest.invite_token}`;
      const dataUrl = await QRCode.toDataURL(url, {
        width: 300,
        margin: 2,
        color: { dark: '#111827', light: '#ffffff' }
      });
      setQrCodeDataUrl(dataUrl);
      setSelectedGuestForQR(guest);
    } catch (err: any) {
      console.error(err);
      alert(`Failed to generate QR Code: ${err.message}`);
    }
  };

  const handleDelete = async (id: string) => {
    setIsDeleting(true);
    const res = await deleteGuest(id);
    if (res?.error) {
      alert(res.error);
    } else {
      setGuests(prev => prev.filter(g => g.id !== id));
      selection.deselect(id);
    }
    setIsDeleting(false);
    setConfirmDeleteId(null);
  };

  // Phase 4b: Bulk delete
  const handleBulkDelete = async () => {
    if (!confirm(`Delete ${selectedIds.size} guest(s)? This cannot be undone.`)) return;
    const ids = Array.from(selectedIds);
    for (let i = 0; i < ids.length; i++) {
      setBulkDeleteProgress(`Deleting ${i + 1} of ${ids.length}…`);
      const res = await deleteGuest(ids[i]);
      if (!res?.error) {
        setGuests(prev => prev.filter(g => g.id !== ids[i]));
      }
      // On error, leave the guest in the list and continue with the rest.
    }
    setBulkDeleteProgress(null);
    selection.clear();
  };

  // Phase 4b: Selection helpers

  /** Fetches a guest's two invite pages and joins them into one image. */
  const fetchCombinedInvite = async (guest: GuestWithMembers, canvas: HTMLCanvasElement) => {
    const pages = await Promise.all([1, 2].map(async pg => {
      const res = await fetch(`/api/invite/${guest.invite_token}/p${pg}`);
      if (!res.ok) throw new Error(`page ${pg} returned ${res.status}`);
      return res.blob();
    }));
    return combineInvitePages(pages, canvas);
  };

  // Phase 4c: ZIP download — one combined image per guest, one archive per tag.
  const handleZipDownload = async (subset?: GuestWithMembers[]) => {
    const targets = subset || guests;
    if (targets.length === 0) return;
    setZipProgress('Preparing…');
    try {
      const JSZip = (await import('jszip')).default;
      const groups = groupGuestsForZip(targets);
      const stamp = new Date().toISOString().slice(0, 10);
      // One canvas for the whole run — 180 guests is a lot of discarded canvases.
      const canvas = document.createElement('canvas');
      const failed: string[] = [];
      let done = 0;

      for (const group of groups) {
        const zip = new JSZip();
        const used = new Set<string>();

        for (const guest of group.guests) {
          done++;
          setZipProgress(`${done}/${targets.length} · ${group.label}: ${guest.first_name}…`);
          try {
            const combined = await fetchCombinedInvite(guest, canvas);
            const base = uniqueFileName(`${guest.last_name}_${guest.first_name}`, used);
            zip.file(`${base}.png`, combined);
          } catch {
            // Record rather than skip silently — at this volume a missing guest
            // is invisible unless we say so.
            failed.push(`${guest.first_name} ${guest.last_name}`);
          }
        }

        setZipProgress(`Building ${group.label}…`);
        // PNGs are already deflated; re-compressing costs CPU and memory for
        // no meaningful saving.
        const content = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
        downloadBlob(content, `invites_${group.label}_${stamp}.zip`);
        // Browsers throttle back-to-back downloads, and Chrome asks permission
        // for more than one — give each a moment to start.
        if (groups.length > 1) await new Promise(r => setTimeout(r, 800));
      }

      setZipProgress(null);
      if (failed.length > 0) {
        alert(
          `${groups.length} archive(s) downloaded, but ${failed.length} invite(s) could not be generated:\n\n` +
          `${failed.join('\n')}\n\nTry those guests again individually.`,
        );
      }
    } catch (err: any) {
      alert(`ZIP download failed: ${err.message}`);
      setZipProgress(null);
    }
  };

  // Phase 4d: Print-ready PDF (operates on subset or all printed guests)
  const printedGuests = guests.filter(g => g.printed_invite);
  const handlePrintPdf = async (subset?: GuestWithMembers[]) => {
    const targets = subset || printedGuests;
    if (targets.length === 0) return;
    setPdfProgress('Preparing…');
    try {
      const { PDFDocument } = await import('pdf-lib');
      const pdf = PDFDocument.create();
      const pageWidth = 5 * 72;   // 5 inches = 360 points
      const pageHeight = 7 * 72;  // 7 inches = 504 points

      for (let i = 0; i < targets.length; i++) {
        const guest = targets[i];
        setPdfProgress(`${i + 1}/${targets.length}: ${guest.first_name}…`);
        for (const pg of [1, 2]) {
          const res = await fetch(`/api/invite/${guest.invite_token}/p${pg}`);
          if (!res.ok) continue;
          const imgBytes = new Uint8Array(await res.arrayBuffer());
          const pngImage = (await pdf).embedPng(imgBytes);
          const page = (await pdf).addPage([pageWidth, pageHeight]);
          page.drawImage(await pngImage, {
            x: 0, y: 0,
            width: pageWidth,
            height: pageHeight,
          });
        }
      }
      setPdfProgress('Building PDF…');
      const pdfBytes = await (await pdf).save();
      const blob = new Blob([pdfBytes as unknown as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
      downloadBlob(blob, `printed_invites_${new Date().toISOString().slice(0, 10)}.pdf`);
      setPdfProgress(null);
    } catch (err: any) {
      alert(`PDF generation failed: ${err.message}`);
      setPdfProgress(null);
    }
  };

  // Phase 4a: Expiry date formatting
  const formatExpiry = (expiresAt: string | null) => {
    if (!expiresAt) return null;
    const d = new Date(expiresAt);
    const now = new Date();
    const isExpired = d < now;
    const diffDays = Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    const isUpcoming = !isExpired && diffDays <= 7;
    return {
      text: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      isExpired,
      isUpcoming,
    };
  };

  const attendingSummary = (guest: GuestWithMembers) => {
    const members = guest.guest_members;
    if (guest.rsvp_status !== 'attending') return null;
    if (members.length > 0) {
      // Named members: show how many confirmed yes (+ primary guest = +1)
      const yes = members.filter(m => m.is_attending === true).length;
      const total = guest.party_size;
      return `${yes + 1} / ${total} attending`;
    }
    // Legacy (no named members): fall back to stored attending_count
    if (guest.attending_count && guest.attending_count > 0) {
      return `${guest.attending_count} / ${guest.party_size} attending`;
    }
    return null;
  };

  // Phase 5c: Summary stats (computed from ALL guests, not filtered)
  const stats = computeGuestStats(guests);

  return (
    <div>
      {/* Shared datalist for tag autocomplete */}
      <datalist id="tagSuggestions">
        {uniqueTags.map(t => <option key={t} value={t} />)}
      </datalist>

      {/* Phase 5c: Summary Stats Bar */}
      <StatsBar stats={stats} />

      <div className={styles.toolbar}>
        <div className={styles.toolbarRow}>
          <button className={styles.exportButton} onClick={exportCsv} title="One row per invitation">
            Export CSV
          </button>
          <button
            className={styles.exportButton}
            onClick={exportFullCsv}
            title="One row per person — includes party members and unnamed slots"
          >
            Export Full List
          </button>

          <button className={styles.templateButton} onClick={downloadTemplate} type="button">
            Download Template
          </button>

          <input
            type="file"
            id="csv-file-input"
            ref={fileInputRef}
            accept=".csv"
            onChange={handleImport}
            disabled={isImporting}
            className={styles.hiddenFileInput}
            tabIndex={-1}
          />
          <label
            htmlFor="csv-file-input"
            className={`${styles.importButton} ${isImporting ? styles.importButtonDisabled : ''}`}
            role="button"
          >
            {isImporting ? 'Importing...' : 'Import CSV'}
          </label>

          <button className={styles.addButton} onClick={() => setShowAddModal(true)}>
            + Add Guest
          </button>

          <span className={styles.toolbarDivider} />

          {/* Phase 4c: ZIP download (all guests) */}
          <button
            className={styles.zipBtn}
            disabled={!!zipProgress || guests.length === 0}
            onClick={() => handleZipDownload()}
          >
            {zipProgress || '📦 Download ZIP'}
          </button>

          {/* Phase 4d: Print-ready PDF (all printed guests) */}
          <button
            className={styles.printPdfBtn}
            disabled={!!pdfProgress || printedGuests.length === 0}
            onClick={() => handlePrintPdf()}
            title={printedGuests.length === 0 ? 'No guests flagged for printed invites' : `Generate PDF for ${printedGuests.length} printed invite(s)`}
          >
            {pdfProgress || `🖨️ Print PDF (${printedGuests.length})`}
          </button>
        </div>
      </div>

      {/* Phase 4b: Bulk action toolbar */}
      {selectedIds.size > 0 && (
        <div className={styles.bulkBar}>
          <span className={styles.bulkBarInfo}>
            {selectedIds.size} guest{selectedIds.size !== 1 ? 's' : ''} selected
          </span>
          <div className={styles.bulkBarActions}>
            <button
              className={styles.zipBtn}
              disabled={!!zipProgress}
              onClick={() => handleZipDownload(guests.filter(g => selectedIds.has(g.id)))}
              style={{ fontSize: '0.8rem', padding: '0.4rem 0.9rem' }}
            >
              {zipProgress || `📦 ZIP Selected (${selectedIds.size})`}
            </button>
            {(() => {
              const selectedPrinted = guests.filter(g => selectedIds.has(g.id) && g.printed_invite);
              return selectedPrinted.length > 0 && (
                <button
                  className={styles.printPdfBtn}
                  disabled={!!pdfProgress}
                  onClick={() => handlePrintPdf(selectedPrinted)}
                  style={{ fontSize: '0.8rem', padding: '0.4rem 0.9rem' }}
                >
                  {pdfProgress || `🖨️ PDF Selected (${selectedPrinted.length})`}
                </button>
              );
            })()}
            <button
              className={styles.bulkDeleteBtn}
              onClick={handleBulkDelete}
              disabled={!!bulkDeleteProgress}
            >
              {bulkDeleteProgress || `🗑️ Delete (${selectedIds.size})`}
            </button>
            <button
              className={styles.bulkDeselectBtn}
              onClick={selection.clear}
            >
              Deselect All
            </button>
          </div>
        </div>
      )}

      {/* Phase 5a: Search & Filter Bar */}
      <div className={styles.searchFilterBar}>
        <input
          type="text"
          className={styles.searchInput}
          placeholder="Search by name or email…"
          value={filters.search}
          onChange={e => setSearch(e.target.value)}
        />
        <select className={styles.filterSelect} value={filters.status} onChange={e => setStatus(e.target.value as never)}>
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="attending">Attending</option>
          <option value="declined">Declined</option>
        </select>
        <select className={styles.filterSelect} value={filters.ceremony} onChange={e => setCeremony(e.target.value as never)}>
          <option value="all">All Ceremony</option>
          <option value="yes">Ceremony: Yes</option>
          <option value="no">Ceremony: No</option>
        </select>
        <select className={styles.filterSelect} value={filters.printed} onChange={e => setPrinted(e.target.value as never)}>
          <option value="all">All Invite Types</option>
          <option value="yes">Printed Only</option>
          <option value="no">Digital Only</option>
        </select>
        {uniqueTags.length > 0 && (
          <select className={styles.filterSelect} value={filters.tag} onChange={e => setTag(e.target.value)}>
            <option value="all">All Tags</option>
            {uniqueTags.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        )}
        {hasActiveFilters && (
          <button className={styles.filterReset} onClick={resetFilters}>Clear Filters</button>
        )}

        {/* Phase 5b: View toggle */}
        <div className={styles.viewToggle}>
          <button
            className={`${styles.viewToggleBtn} ${!compactView ? styles.viewToggleBtnActive : ''}`}
            onClick={() => toggleView(false)}
            title="Expanded view"
          >
            ☰
          </button>
          <button
            className={`${styles.viewToggleBtn} ${compactView ? styles.viewToggleBtnActive : ''}`}
            onClick={() => toggleView(true)}
            title="Compact view"
          >
            ≡
          </button>
        </div>
        {hasActiveFilters && (
          <span style={{ fontSize: '0.78rem', color: '#6b7280' }}>
            Showing {filteredGuests.length} of {guests.length}
          </span>
        )}
      </div>

      <div className={styles.tableContainer}>
        <table className={`${styles.table} ${compactView ? styles.tableCompact : ''}`}>
          <thead>
            <tr>
              {/* Phase 4b: Select All checkbox */}
              <th className={styles.selectAllTh}>
                <input
                  type="checkbox"
                  className={styles.selectCheckbox}
                  checked={selection.allSelected(filteredGuests.map(g => g.id))}
                  onChange={() => selection.toggleAll(filteredGuests.map(g => g.id))}
                  aria-label="Select all visible guests"
                />
              </th>
              <th style={{ width: '2rem' }}></th>
              <SortableHeader label="Name" sortKey="name" sort={sort} onSort={toggleSort} />
              <SortableHeader label="Party" sortKey="party" sort={sort} onSort={toggleSort} />
              <SortableHeader label="Ceremony" sortKey="ceremony" sort={sort} onSort={toggleSort} />
              <SortableHeader label="Status" sortKey="status" sort={sort} onSort={toggleSort} />
              <SortableHeader label="Tag" sortKey="tag" sort={sort} onSort={toggleSort} />
              <SortableHeader label="Sent" sortKey="sent" sort={sort} onSort={toggleSort} align="center" />
              <SortableHeader label="Opened" sortKey="opened" sort={sort} onSort={toggleSort} align="center" />
              {!compactView && <SortableHeader label="RSVP&apos;d At" sortKey="responded" sort={sort} onSort={toggleSort} />}
              {!compactView && <SortableHeader label="RSVP By" sortKey="expires" sort={sort} onSort={toggleSort} />}
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {sortedGuests.map((guest) => {
              const expiry = formatExpiry(guest.token_expires_at);
              return (
              <React.Fragment key={guest.id}>
                <tr>
                  {/* Phase 4b: Row checkbox */}
                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      className={styles.selectCheckbox}
                      checked={selectedIds.has(guest.id)}
                      onChange={() => selection.toggle(guest.id)}
                      aria-label={`Select ${guest.first_name} ${guest.last_name}`}
                    />
                  </td>
                  <td>
                    {guest.party_size > 1 && (
                      <button
                        className={styles.expandBtn}
                        onClick={() => toggleRow(guest.id)}
                        aria-label={expandedRows.has(guest.id) ? 'Collapse' : 'Expand'}
                      >
                        {expandedRows.has(guest.id) ? '▾' : '▸'}
                      </button>
                    )}
                  </td>
                  <td>
                    <div className={styles.guestName}>
                      {guest.first_name} {guest.last_name}
                    </div>
                    <div className={styles.guestEmail}>{guest.email || 'No email provided'}</div>
                    {attendingSummary(guest) && (
                      <div className={styles.guestMemberSummary}>{attendingSummary(guest)}</div>
                    )}
                    {seatingSummary(guest) && (
                      <div className={styles.guestSeating}>🪑 {seatingSummary(guest)}</div>
                    )}
                  </td>
                  <td>{guest.party_size}</td>
                  <td>
                    {guest.ceremony_invited && guest.attending_ceremony === false ? (
                      <span className={`${styles.statusBadge} ${styles.statusdeclined}`} title="Invited to the ceremony but attending the reception only">
                        Reception only
                      </span>
                    ) : (
                      <span className={`${styles.statusBadge} ${guest.ceremony_invited ? styles.statusattending : styles.statuspending}`}>
                        {guest.ceremony_invited ? 'Yes' : 'No'}
                      </span>
                    )}
                  </td>
                  <td>
                    <span className={`${styles.statusBadge} ${styles['status' + guest.rsvp_status]}`}>
                      {guest.rsvp_status}
                    </span>
                  </td>
                  <td className={styles.tagCell}>
                    {guest.tag
                      ? <span className={styles.tagBadge} title={guest.tag}>{guest.tag}</span>
                      : <span className={styles.openedNever}>—</span>}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      className={styles.selectCheckbox}
                      checked={!!guest.invite_sent_at}
                      onChange={e => handleInviteSent(guest, e.target.checked)}
                      aria-label={`Invite sent to ${guest.first_name} ${guest.last_name}`}
                      title={guest.invite_sent_at
                        ? `Invite sent ${new Date(guest.invite_sent_at).toLocaleDateString()}`
                        : 'Mark this invite as sent'}
                    />
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    {guest.access_count ? (
                      <span
                        className={styles.openedCount}
                        title={guest.last_accessed_at
                          ? `Last opened ${new Date(guest.last_accessed_at).toLocaleString()}`
                          : undefined}
                      >
                        {guest.access_count}
                      </span>
                    ) : (
                      <span className={styles.openedNever} title="This guest has never opened their invite">—</span>
                    )}
                  </td>
                  {!compactView && (
                  <td>
                    {guest.rsvp_responded_at
                      ? new Date(guest.rsvp_responded_at).toLocaleDateString()
                      : '-'}
                  </td>
                  )}
                  {!compactView && (
                  <td>
                    {expiry ? (
                      <span className={`${styles.expiryDate} ${expiry.isExpired ? styles.expiryExpired : expiry.isUpcoming ? styles.expiryUpcoming : ''}`}>
                        {expiry.text}
                      </span>
                    ) : '—'}
                  </td>
                  )}
                  <td className={styles.actions}>
                    <button className={styles.editButton} onClick={() => setEditingGuest(guest)} title="Edit Guest">
                      Edit
                    </button>
                    <button className={styles.qrButton} onClick={() => generateQRCode(guest)} title="View QR Code">
                      QR Code
                    </button>
                    <button className={styles.qrButton} onClick={() => { setSelectedGuestForInvite(guest); setInvitePage(1); }} title="View Invite">
                      🎨 Invite
                    </button>
                    {confirmDeleteId === guest.id ? (
                      <span className={styles.confirmDelete}>
                        <span className={styles.confirmDeleteText}>Sure?</span>
                        <button
                          className={styles.confirmYesBtn}
                          onClick={() => handleDelete(guest.id)}
                          disabled={isDeleting}
                        >
                          {isDeleting ? '…' : 'Yes'}
                        </button>
                        <button
                          className={styles.confirmNoBtn}
                          onClick={() => setConfirmDeleteId(null)}
                          disabled={isDeleting}
                        >
                          No
                        </button>
                      </span>
                    ) : (
                      <button
                        className={styles.deleteButton}
                        onClick={() => setConfirmDeleteId(guest.id)}
                        title="Delete Guest"
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
                {expandedRows.has(guest.id) && (
                  <MemberSubRow
                    key={`${guest.id}-members`}
                    members={guest.guest_members}
                    partySize={guest.party_size}
                    attendingCount={guest.attending_count}
                    rsvpStatus={guest.rsvp_status}
                  />
                )}
              </React.Fragment>
            );
            })}
            {filteredGuests.length === 0 && (
              <tr>
                <td colSpan={compactView ? 10 : 12} className={styles.emptyState}>
                  {hasActiveFilters
                    ? 'No guests match your filters.'
                    : 'No guests added yet. Click "Add Guest" to start.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* ── Add Guest Modal ──────────────────────────────── */}
      {showAddModal && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal} style={{ maxWidth: '600px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className={styles.modalHeader}>
              <h2>Add New Guest</h2>
              <button className={styles.closeButton} onClick={() => setShowAddModal(false)}>×</button>
            </div>
            <form action={formAction} className={styles.form}>
              {/* Hidden members JSON */}
              <input type="hidden" name="members" value={JSON.stringify(addMembers)} />

              <div className={styles.formRow}>
                <div className={styles.inputGroup}>
                  <label htmlFor="firstName">First Name</label>
                  <input type="text" id="firstName" name="firstName" required />
                </div>
                <div className={styles.inputGroup}>
                  <label htmlFor="lastName">Last Name</label>
                  <input type="text" id="lastName" name="lastName" required />
                </div>
              </div>
              <div className={styles.formRow}>
                <div className={styles.inputGroup}>
                  <label htmlFor="email">Email (Optional)</label>
                  <input type="email" id="email" name="email" />
                </div>
                <div className={styles.inputGroup}>
                  <label htmlFor="partySize">Party Size (including them)</label>
                  <input
                    type="number"
                    id="partySize"
                    name="partySize"
                    min="1"
                    value={addPartySize}
                    onChange={e => handleAddPartySizeChange(parseInt(e.target.value, 10) || 1)}
                    required
                  />
                </div>
              </div>

              <div className={styles.checkboxGroup}>
                <label htmlFor="ceremonyInvited" className={styles.checkboxLabel}>
                  <input type="checkbox" id="ceremonyInvited" name="ceremonyInvited" />
                  <span>Invited to ceremony</span>
                </label>
                <p className={styles.checkboxHint}>Leave unchecked for reception-only guests</p>
              </div>

              <div className={styles.checkboxGroup}>
                <label htmlFor="printedInvite" className={styles.checkboxLabel}>
                  <input type="checkbox" id="printedInvite" name="printedInvite" />
                  <span>Printed invite</span>
                </label>
                <p className={styles.checkboxHint}>Will receive a physical 5×7 printed invite</p>
              </div>

              <div className={styles.inputGroup} style={{ marginBottom: '1rem' }}>
                <label htmlFor="tag">Tag (Optional)</label>
                <input type="text" id="tag" name="tag" placeholder="e.g. Bride Party, Family, Friend" list="tagSuggestions" />
              </div>

              <div className={styles.inputGroup} style={{ marginBottom: '1rem' }}>
                <label htmlFor="rsvpDeadline">RSVP Deadline (Optional)</label>
                <input type="date" id="rsvpDeadline" name="rsvpDeadline" />
                <p className={styles.checkboxHint}>Guest cannot RSVP &quot;Yes&quot; after this date</p>
              </div>

              {addPartySize > 1 && (
                <MemberEditor members={addMembers} onChange={setAddMembers} />
              )}

              {addState?.error && (
                <div className={styles.error}>{addState.error}</div>
              )}

              <div className={styles.modalActions}>
                <button type="button" className={styles.cancelButton} onClick={() => setShowAddModal(false)}>
                  Cancel
                </button>
                <button type="submit" className={styles.submitButton} disabled={isPending}>
                  {isPending ? 'Adding...' : 'Add Guest'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── CSV Import Preview ───────────────────────────── */}
      {importPreview && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal} style={{ maxWidth: '760px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className={styles.modalHeader}>
              <h2>Review Import</h2>
              <button className={styles.closeButton} onClick={() => setImportPreview(null)}>×</button>
            </div>

            {/* .form supplies the modal's body padding (matches the other modals) */}
            <div className={styles.form}>
            <div className={styles.importSummary}>
              <div className={`${styles.importStat} ${styles.importStatOk}`}>
                <span className={styles.importStatValue}>{importPreview.validCount}</span>
                <span className={styles.importStatLabel}>Will import</span>
              </div>
              <div className={`${styles.importStat} ${importPreview.errorCount > 0 ? styles.importStatErr : ''}`}>
                <span className={styles.importStatValue}>{importPreview.errorCount}</span>
                <span className={styles.importStatLabel}>Will be skipped</span>
              </div>
              <div className={`${styles.importStat} ${importPreview.warningCount > 0 ? styles.importStatWarn : ''}`}>
                <span className={styles.importStatValue}>{importPreview.warningCount}</span>
                <span className={styles.importStatLabel}>With warnings</span>
              </div>
              <div className={styles.importStat}>
                <span className={styles.importStatValue}>{importPreview.total}</span>
                <span className={styles.importStatLabel}>Rows in file</span>
              </div>
            </div>

            {importPreview.errorCount > 0 && (
              <p className={styles.importNote}>
                Rows with errors are skipped — the rest still import. Fix them in your file and re-import if you need them.
              </p>
            )}

            <div className={styles.importRows}>
              {importPreview.rows.map(({ row, issues, valid }) => {
                const name = `${row.firstName} ${row.lastName}`.trim() || '(no name)';
                if (valid && issues.length === 0) return null; // clean rows need no detail
                return (
                  <div key={row.rowNumber} className={`${styles.importRow} ${valid ? styles.importRowWarn : styles.importRowErr}`}>
                    <div className={styles.importRowHead}>
                      <span className={styles.importRowNum}>Row {row.rowNumber}</span>
                      <span className={styles.importRowName}>{name}</span>
                      <span className={valid ? styles.importBadgeWarn : styles.importBadgeErr}>
                        {valid ? 'Imports with warnings' : 'Skipped'}
                      </span>
                    </div>
                    <ul className={styles.importIssues}>
                      {issues.map((issue, i) => (
                        <li key={i} className={issue.level === 'error' ? styles.importIssueErr : styles.importIssueWarn}>
                          {issue.level === 'error' ? '✕' : '⚠'} {issue.message}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
              {importPreview.rows.every(r => r.valid && r.issues.length === 0) && (
                <p className={styles.importAllGood}>
                  ✓ All {importPreview.total} rows look good — nothing to fix.
                </p>
              )}
            </div>

            <div className={styles.modalActions}>
              <button className={styles.cancelButton} onClick={() => setImportPreview(null)} disabled={isImporting}>
                Cancel
              </button>
              <button
                className={styles.submitButton}
                onClick={confirmImport}
                disabled={isImporting || importPreview.validCount === 0}
              >
                {isImporting
                  ? 'Importing…'
                  : importPreview.validCount === 0
                  ? 'Nothing to import'
                  : `Import ${importPreview.validCount} guest${importPreview.validCount === 1 ? '' : 's'}`}
              </button>
            </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Edit Guest Modal ─────────────────────────────── */}
      {editingGuest && (
        <EditGuestModal
          guest={editingGuest}
          onClose={() => setEditingGuest(null)}
          seatingTables={seatingTables}
          seating={seating}
          onAssignSeat={handleAssignSeat}
        />
      )}

      {/* ── QR Code Modal ────────────────────────────────── */}
      {selectedGuestForQR && (
        <div className={styles.modalOverlay} onClick={() => setSelectedGuestForQR(null)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()} style={{ textAlign: 'center', width: 'auto' }}>
            <div className={styles.modalHeader}>
              <h2>Invitation for {selectedGuestForQR.first_name}</h2>
              <button className={styles.closeButton} onClick={() => setSelectedGuestForQR(null)}>×</button>
            </div>
            <div className={styles.qrContainer}>
              {qrCodeDataUrl && <img src={qrCodeDataUrl} alt="QR Code" className={styles.qrImage} />}
              <p className={styles.qrHelpText}>Scan this code to RSVP</p>
              <div className={styles.linkContainer}>
                <input
                  type="text"
                  readOnly
                  value={`${baseUrl}/rsvp/${selectedGuestForQR.invite_token}`}
                  className={styles.linkInput}
                  onClick={e => e.currentTarget.select()}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Invite Preview Modal ────────────────────────── */}
      {selectedGuestForInvite && (
        <div className={styles.modalOverlay} onClick={() => setSelectedGuestForInvite(null)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()} style={{ maxWidth: '520px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className={styles.modalHeader}>
              <h2>Invite Preview — {selectedGuestForInvite.first_name} {selectedGuestForInvite.last_name}</h2>
              <button className={styles.closeButton} onClick={() => setSelectedGuestForInvite(null)}>×</button>
            </div>
            <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
              {/* Page toggle */}
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  className={invitePage === 1 ? styles.submitButton : styles.cancelButton}
                  style={{ padding: '6px 16px', fontSize: '13px' }}
                  onClick={() => setInvitePage(1)}
                >
                  Page 1 — Front
                </button>
                <button
                  className={invitePage === 2 ? styles.submitButton : styles.cancelButton}
                  style={{ padding: '6px 16px', fontSize: '13px' }}
                  onClick={() => setInvitePage(2)}
                >
                  Page 2 — Back
                </button>
              </div>

              {/* Preview image */}
              <div style={{ width: '100%', borderRadius: '8px', overflow: 'hidden', border: '1px solid #e5e7eb' }}>
                <img
                  src={`/api/invite/${selectedGuestForInvite.invite_token}/p${invitePage}`}
                  alt={`Invite page ${invitePage}`}
                  style={{ width: '100%', height: 'auto', display: 'block' }}
                />
              </div>

              {/* Download buttons */}
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                <button
                  className={styles.submitButton}
                  disabled={inviteDownloading}
                  onClick={async () => {
                    setInviteDownloading(true);
                    try {
                      const res = await fetch(`/api/invite/${selectedGuestForInvite.invite_token}/p${invitePage}`);
                      if (!res.ok) throw new Error(`Server returned ${res.status}`);
                      const blob = await res.blob();
                      downloadBlob(blob, `${selectedGuestForInvite.last_name}_invite_p${invitePage}.png`);
                    } catch (err: any) {
                      alert(`Download failed: ${err.message}`);
                    }
                    setInviteDownloading(false);
                  }}
                >
                  {inviteDownloading ? 'Downloading…' : `Download Page ${invitePage}`}
                </button>
                <button
                  className={styles.submitButton}
                  disabled={inviteDownloading}
                  style={{ background: '#6366f1' }}
                  onClick={async () => {
                    setInviteDownloading(true);
                    try {
                      // The single-guest version of the ZIP: one image to send.
                      const combined = await fetchCombinedInvite(
                        selectedGuestForInvite,
                        document.createElement('canvas'),
                      );
                      downloadBlob(
                        combined,
                        `${selectedGuestForInvite.last_name}_${selectedGuestForInvite.first_name}_invite.png`,
                      );
                    } catch (err: any) {
                      alert(`Download failed: ${err.message}`);
                    }
                    setInviteDownloading(false);
                  }}
                >
                  {inviteDownloading ? 'Downloading…' : 'Download Combined'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
