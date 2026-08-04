'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  createTable, updateTable, deleteTable, reorderTables, assignSeat, unassignSeat,
  setSeatingVisibility, type PersonType,
} from './actions';
import type { RsvpStatus } from '@/lib/seating-status';
import styles from './seating.module.css';

export type { RsvpStatus };
export type SeatTable = { id: string; name: string; capacity: number };
export type SeatPerson = {
  key: string;            // "guest:<id>" | "member:<id>"
  type: PersonType;
  id: string;
  name: string;
  partyName: string;
  tableId: string | null;
  status: RsvpStatus;
};

// Muted palette harmonizing with the site's champagne/dusty-blue tokens.
const PALETTE = [
  '#B5A372', '#6E8CA0', '#A97C6E', '#7E8A6B', '#8A6EA0',
  '#B08A4F', '#5E7E8C', '#9C6B72', '#6B8E7B', '#8E7B5E',
];

export default function SeatingManager({
  initialTables,
  people: initialPeople,
  initialSeatingVisible = false,
}: {
  initialTables: SeatTable[];
  people: SeatPerson[];
  initialSeatingVisible?: boolean;
}) {
  const [tables, setTables] = useState<SeatTable[]>(initialTables);
  const [people, setPeople] = useState<SeatPerson[]>(initialPeople);
  const [seatingVisible, setSeatingVisibleState] = useState(initialSeatingVisible);

  const [search, setSearch] = useState('');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [manageOpen, setManageOpen] = useState(initialTables.length === 0);
  // Which RSVP statuses show in the "To be seated" pool (multi-select). Declined
  // is off by default so you don't accidentally seat someone who isn't coming.
  const [statusFilter, setStatusFilter] = useState<Set<RsvpStatus>>(
    () => new Set<RsvpStatus>(['attending', 'pending']),
  );
  const toggleStatus = (s: RsvpStatus) =>
    setStatusFilter(prev => {
      const next = new Set(prev);
      if (next.has(s)) next.delete(s); else next.add(s);
      return next;
    });

  // Add / edit table forms
  const [newName, setNewName] = useState('');
  const [newCap, setNewCap] = useState(8);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editCap, setEditCap] = useState(8);

  // Drag + drop transient state. Refs are read inside event handlers; the state
  // mirrors are what render reads (refs must not be accessed during render).
  // `dragMode` distinguishes seating a person from reordering a table card.
  const dragMode = useRef<null | 'person' | 'table'>(null);
  const dragKeys = useRef<string[]>([]);
  const dragTableId = useRef<string | null>(null);
  const [draggingKeys, setDraggingKeys] = useState<string[]>([]);
  const [dropTarget, setDropTarget] = useState<{ id: string; ok: boolean } | null>(null);
  const [reorderTarget, setReorderTarget] = useState<string | null>(null);
  const [poolHot, setPoolHot] = useState(false);
  const [flashId, setFlashId] = useState<string | null>(null);

  // Venue QR modal
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [seatingUrl, setSeatingUrl] = useState('');

  /* ── Derived ── */
  const occupancy = useMemo(() => {
    const m: Record<string, number> = {};
    for (const p of people) if (p.tableId) m[p.tableId] = (m[p.tableId] || 0) + 1;
    return m;
  }, [people]);

  const partyColor = useMemo(() => {
    const parties = Array.from(new Set(people.map(p => p.partyName))).sort();
    const m: Record<string, string> = {};
    parties.forEach((name, i) => { m[name] = PALETTE[i % PALETTE.length]; });
    return m;
  }, [people]);

  // Attendance-aware counts. "To place" only counts people who plan to attend
  // (attending or not-yet-responded) — declined people shouldn't need a seat.
  const attendingSeated = people.filter(p => p.tableId && p.status === 'attending').length;
  const attendingTotal = people.filter(p => p.status === 'attending').length;
  const seatedNotAttending = people.filter(p => p.tableId && p.status !== 'attending').length;
  const toPlaceCount = people.filter(p => !p.tableId && p.status !== 'declined').length;

  // Pool: unassigned people grouped by party, filtered by the selected statuses.
  const poolGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const groups = new Map<string, SeatPerson[]>();
    for (const p of people) {
      if (p.tableId) continue;
      if (!statusFilter.has(p.status)) continue;
      if (q && !p.name.toLowerCase().includes(q) && !p.partyName.toLowerCase().includes(q)) continue;
      if (!groups.has(p.partyName)) groups.set(p.partyName, []);
      groups.get(p.partyName)!.push(p);
    }
    return Array.from(groups.entries());
  }, [people, search, statusFilter]);

  // Unseated counts per status, for the filter-chip labels.
  const unseatedByStatus = useMemo(() => {
    const c: Record<RsvpStatus, number> = { attending: 0, pending: 0, declined: 0 };
    for (const p of people) if (!p.tableId) c[p.status]++;
    return c;
  }, [people]);

  const peopleAt = (tableId: string) => people.filter(p => p.tableId === tableId);

  /* ── Move logic (optimistic, capacity-enforced) ── */
  const flashTable = (id: string) => {
    setFlashId(id);
    setTimeout(() => setFlashId(cur => (cur === id ? null : cur)), 500);
  };

  const movePeople = async (keys: string[], tableId: string | null) => {
    const persons = keys
      .map(k => people.find(p => p.key === k))
      .filter((p): p is SeatPerson => !!p);
    const incoming = persons.filter(p => p.tableId !== tableId);
    if (incoming.length === 0) { setSelectedKey(null); return; }

    if (tableId) {
      const t = tables.find(x => x.id === tableId);
      if (!t) return;
      const space = t.capacity - (occupancy[tableId] || 0);
      if (incoming.length > space) { flashTable(tableId); return; }
    }

    const prev = new Map(persons.map(p => [p.key, p.tableId]));
    const keySet = new Set(keys);
    setPeople(ps => ps.map(p => (keySet.has(p.key) ? { ...p, tableId } : p)));
    setSelectedKey(null);

    for (const p of incoming) {
      const res = tableId
        ? await assignSeat(p.type, p.id, tableId)
        : await unassignSeat(p.type, p.id);
      if (res?.error) {
        setPeople(ps => ps.map(x => (x.key === p.key ? { ...x, tableId: prev.get(p.key) ?? null } : x)));
        alert(res.error);
      }
    }
  };

  /* ── Drag handlers ── */
  const startDrag = (keys: string[], e: React.DragEvent) => {
    dragMode.current = 'person';
    dragKeys.current = keys;
    setDraggingKeys(keys);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', keys.join(','));
  };
  const startTableDrag = (id: string, e: React.DragEvent) => {
    dragMode.current = 'table';
    dragTableId.current = id;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  };
  const endDrag = () => {
    dragMode.current = null; dragKeys.current = []; dragTableId.current = null;
    setDraggingKeys([]); setDropTarget(null); setReorderTarget(null); setPoolHot(false);
  };

  const overTable = (t: SeatTable, e: React.DragEvent) => {
    if (dragMode.current === 'table') {
      if (dragTableId.current && dragTableId.current !== t.id) { e.preventDefault(); setReorderTarget(t.id); }
      return;
    }
    if (!dragKeys.current.length) return;
    e.preventDefault();
    const incoming = dragKeys.current.filter(k => {
      const p = people.find(x => x.key === k); return p && p.tableId !== t.id;
    }).length;
    const space = t.capacity - (occupancy[t.id] || 0);
    setDropTarget({ id: t.id, ok: incoming <= space });
  };
  const dropOnTable = (t: SeatTable, e: React.DragEvent) => {
    e.preventDefault();
    if (dragMode.current === 'table') {
      const from = dragTableId.current;
      endDrag();
      if (from) reorderTable(from, t.id);
      return;
    }
    const keys = [...dragKeys.current];
    endDrag();
    movePeople(keys, t.id);
  };

  // Move table `fromId` to the position of `toId`; optimistic, revert on error.
  const reorderTable = async (fromId: string, toId: string) => {
    const prev = tables;
    const next = [...tables];
    const fromIdx = next.findIndex(t => t.id === fromId);
    const toIdx = next.findIndex(t => t.id === toId);
    if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setTables(next);
    const res = await reorderTables(next.map(t => t.id));
    if (res?.error) { setTables(prev); alert(res.error); }
  };

  /* ── Tap-to-assign fallback ── */
  const tapChip = (key: string) => setSelectedKey(cur => (cur === key ? null : key));
  const tapTable = (t: SeatTable) => { if (selectedKey) movePeople([selectedKey], t.id); };

  /* ── Table CRUD ── */
  const handleAddTable = async () => {
    const res = await createTable(newName, newCap);
    if (res.error) { alert(res.error); return; }
    if (res.table) { setTables(prev => [...prev, res.table!]); setNewName(''); setNewCap(8); }
  };
  const startEdit = (t: SeatTable) => { setEditingId(t.id); setEditName(t.name); setEditCap(t.capacity); };
  const saveEdit = async (id: string) => {
    const res = await updateTable(id, editName, editCap);
    if (res?.error) { alert(res.error); return; }
    setTables(prev => prev.map(t => (t.id === id ? { ...t, name: editName.trim(), capacity: editCap } : t)));
    setEditingId(null);
  };
  const handleDeleteTable = async (t: SeatTable) => {
    if (!confirm(`Delete "${t.name}"? Anyone seated there will move back to "To be seated".`)) return;
    const res = await deleteTable(t.id);
    if (res?.error) { alert(res.error); return; }
    setTables(prev => prev.filter(x => x.id !== t.id));
    setPeople(prev => prev.map(p => (p.tableId === t.id ? { ...p, tableId: null } : p)));
  };

  /* ── Export CSV ── */
  const handleExportCsv = () => {
    const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const rows = [['Table', 'Guest', 'Type']];
    for (const t of tables) {
      for (const p of peopleAt(t.id)) rows.push([t.name, p.name, p.type === 'member' ? 'Party member' : 'Guest']);
    }
    for (const p of people.filter(x => !x.tableId)) {
      rows.push(['(Unassigned)', p.name, p.type === 'member' ? 'Party member' : 'Guest']);
    }
    const csv = rows.map(r => r.map(cell).join(',')).join('\r\n');
    const blob = new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'seating-chart.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  /* ── Guest visibility toggle ── */
  const handleToggleVisibility = async () => {
    const next = !seatingVisible;
    setSeatingVisibleState(next); // optimistic
    const res = await setSeatingVisibility(next);
    if (res?.error) { setSeatingVisibleState(!next); alert(res.error); }
  };

  /* ── Venue QR ── */
  const handleVenueQr = async () => {
    const url = `${window.location.origin}/seating`;
    setSeatingUrl(url);
    const QRCode = await import('qrcode');
    setQrDataUrl(await QRCode.toDataURL(url, { width: 600, margin: 2 }));
  };

  // A small RSVP flag for pending / not-attending people (nothing for attending).
  const statusFlag = (status: RsvpStatus) => {
    if (status === 'pending') return <span className={styles.flagPending} title="Hasn’t RSVP’d yet">no RSVP</span>;
    if (status === 'declined') return <span className={styles.flagDeclined} title="Not attending">not attending</span>;
    return null;
  };

  return (
    <>
      {/* ── Toolbar ── */}
      <div className={styles.toolbar}>
        <span className={styles.stat}>
          <b>{attendingSeated}</b>/<b>{attendingTotal}</b> attending seated · <b>{toPlaceCount}</b> to place · <b>{tables.length}</b> tables
        </span>
        {seatedNotAttending > 0 && (
          <span className={styles.warnStat} title="Seated, but declined or hasn’t RSVP’d">
            ⚠ {seatedNotAttending} seated but not attending
          </span>
        )}
        <span className={styles.toolSpacer} />
        <button className={styles.toolBtn} onClick={() => setManageOpen(o => !o)}>
          {manageOpen ? 'Hide tables' : 'Manage tables'}
        </button>
        <button className={styles.toolBtn} onClick={handleExportCsv} disabled={people.length === 0}>⬇ Export CSV</button>
        <Link href="/seating-chart" target="_blank" className={styles.toolBtn}>🖨 Print chart</Link>
        <button className={styles.toolBtn} onClick={handleVenueQr}>🔗 Venue QR</button>
        <div className={`${styles.visToggle} ${seatingVisible ? styles.visToggleOn : ''}`}>
          <span className={styles.visLabel}>Guests can see seats</span>
          <button
            type="button"
            role="switch"
            aria-checked={seatingVisible}
            className={styles.switch}
            onClick={handleToggleVisibility}
            title="When on, guests see their table on the RSVP confirmation page"
          >
            <span className={styles.switchKnob} />
          </button>
          <span className={styles.visState}>{seatingVisible ? 'On' : 'Off'}</span>
        </div>
      </div>

      {/* ── Manage tables (collapsible) ── */}
      {manageOpen && (
        <div className={styles.managePanel}>
          <div className={styles.addTable}>
            <input
              className={styles.input}
              placeholder="Table name (e.g. Table 1)"
              value={newName}
              onChange={e => setNewName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleAddTable(); }}
            />
            <input className={styles.capInput} type="number" min={1} value={newCap}
              onChange={e => setNewCap(+e.target.value)} aria-label="Capacity" />
            <button className={styles.addBtn} onClick={handleAddTable}>+ Add table</button>
          </div>
          {tables.length > 0 && (
            <ul className={styles.manageList}>
              {tables.map(t => (
                <li key={t.id} className={styles.manageRow}>
                  {editingId === t.id ? (
                    <div className={styles.tableEdit}>
                      <input className={styles.input} value={editName} onChange={e => setEditName(e.target.value)} />
                      <input className={styles.capInput} type="number" min={1} value={editCap} onChange={e => setEditCap(+e.target.value)} />
                      <button className={styles.smallBtn} onClick={() => saveEdit(t.id)}>Save</button>
                      <button className={styles.smallBtnGhost} onClick={() => setEditingId(null)}>Cancel</button>
                    </div>
                  ) : (
                    <>
                      <span className={styles.manageName}>{t.name}</span>
                      <span className={styles.occ}>{occupancy[t.id] || 0}/{t.capacity}</span>
                      <button className={styles.iconBtn} title="Rename / capacity" onClick={() => startEdit(t)}>✏️</button>
                      <button className={styles.iconBtn} title="Delete" onClick={() => handleDeleteTable(t)}>🗑️</button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* ── Board ── */}
      <div className={styles.board}>
        {/* Pool */}
        <aside
          className={`${styles.pool} ${poolHot ? styles.poolHot : ''}`}
          onDragOver={e => { if (dragKeys.current.length) { e.preventDefault(); setPoolHot(true); } }}
          onDragLeave={() => setPoolHot(false)}
          onDrop={e => { e.preventDefault(); const k = [...dragKeys.current]; endDrag(); movePeople(k, null); }}
        >
          <div className={styles.poolHead}>
            <h3>To be seated <span className={styles.countPill}>{toPlaceCount}</span></h3>
          </div>
          <input
            className={styles.searchInput}
            placeholder="Search name or party…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <div className={styles.statusFilters} role="group" aria-label="Filter by RSVP status">
            {([
              ['attending', 'Attending'],
              ['pending', 'No RSVP'],
              ['declined', 'Not attending'],
            ] as [RsvpStatus, string][]).map(([s, label]) => (
              <button
                key={s}
                type="button"
                className={`${styles.filterChip} ${styles[`fc_${s}`]} ${statusFilter.has(s) ? styles.filterChipOn : ''}`}
                aria-pressed={statusFilter.has(s)}
                onClick={() => toggleStatus(s)}
              >
                {label} <span className={styles.filterChipCount}>{unseatedByStatus[s]}</span>
              </button>
            ))}
          </div>
          {people.length === 0 ? (
            <p className={styles.empty}>Guests appear here once they RSVP “attending”.</p>
          ) : poolGroups.length === 0 ? (
            <p className={styles.empty}>
              {statusFilter.size === 0 ? 'Select a status above to see guests.'
                : search ? 'No match.'
                : 'No one to place with these filters. 🎉'}
            </p>
          ) : (
            <div className={styles.poolList}>
              {poolGroups.map(([party, members]) => {
                const color = partyColor[party];
                const partyKeys = members.map(m => m.key);
                return (
                  <div key={party} className={styles.party} style={{ ['--pc' as string]: color }}>
                    <div
                      className={styles.partyHead}
                      draggable
                      onDragStart={e => startDrag(partyKeys, e)}
                      onDragEnd={endDrag}
                      title="Drag to seat the whole party"
                    >
                      <span className={styles.grip}>⋮⋮</span>
                      <span className={styles.partyName}>{party}</span>
                      <span className={styles.partyCount}>{members.length}</span>
                    </div>
                    <div className={styles.partyPeople}>
                      {members.map(p => (
                        <div
                          key={p.key}
                          className={`${styles.chip} ${selectedKey === p.key ? styles.chipSelected : ''} ${draggingKeys.includes(p.key) ? styles.chipDragging : ''} ${p.status !== 'attending' ? styles.chipFlagged : ''}`}
                          style={{ ['--pc' as string]: color }}
                          draggable
                          onDragStart={e => startDrag([p.key], e)}
                          onDragEnd={endDrag}
                          onClick={() => tapChip(p.key)}
                        >
                          <span className={styles.dot} />
                          <span className={styles.chipName}>{p.name}</span>
                          {statusFlag(p.status)}
                          {p.type === 'member' && <span className={styles.memberTag}>party</span>}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        {/* Tables */}
        <section className={styles.tables}>
          {tables.length === 0 ? (
            <p className={styles.empty}>No tables yet. Use “Manage tables” to add your first one.</p>
          ) : (
            tables.map(t => {
              const seated = peopleAt(t.id);
              const occ = seated.length;
              const full = occ >= t.capacity;
              const warnCount = seated.filter(p => p.status !== 'attending').length;
              const hot = dropTarget?.id === t.id;
              const flash = flashId === t.id;
              const reorderHot = reorderTarget === t.id;
              return (
                <div
                  key={t.id}
                  className={`${styles.table} ${occ === 0 ? styles.tableEmpty : ''} ${hot ? (dropTarget!.ok ? styles.dropOk : styles.dropBad) : ''} ${flash ? styles.dropBad : ''} ${reorderHot ? styles.reorderHot : ''} ${selectedKey ? styles.tableTappable : ''}`}
                  onDragOver={e => overTable(t, e)}
                  onDragLeave={() => { setDropTarget(null); setReorderTarget(cur => (cur === t.id ? null : cur)); }}
                  onDrop={e => dropOnTable(t, e)}
                  onClick={() => tapTable(t)}
                >
                  <div className={styles.tableHead}>
                    <span
                      className={styles.tableGrip}
                      draggable
                      onDragStart={e => startTableDrag(t.id, e)}
                      onDragEnd={endDrag}
                      title="Drag to reorder tables"
                    >⋮⋮</span>
                    <span className={styles.tableName}>{t.name}</span>
                    {warnCount > 0 && (
                      <span className={styles.tableWarn} title={`${warnCount} seated but not attending`}>⚠ {warnCount}</span>
                    )}
                    <span className={`${styles.occ} ${full ? styles.occFull : ''}`}>{occ}/{t.capacity}</span>
                  </div>
                  <div className={styles.seats}>
                    {seated.length === 0 ? (
                      <span className={styles.dropHint}>Drop guests here</span>
                    ) : (
                      seated.map(p => (
                        <div
                          key={p.key}
                          className={`${styles.seat} ${p.status !== 'attending' ? styles.seatWarn : ''}`}
                          style={{ ['--pc' as string]: partyColor[p.partyName] }}
                          draggable
                          onDragStart={e => startDrag([p.key], e)}
                          onDragEnd={endDrag}
                        >
                          <span className={styles.dot} />
                          <span className={styles.chipName}>{p.name}</span>
                          {statusFlag(p.status)}
                          <button
                            className={styles.unseat}
                            title="Move back to unassigned"
                            onClick={e => { e.stopPropagation(); movePeople([p.key], null); }}
                          >×</button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })
          )}
        </section>
      </div>

      {/* ── Venue QR modal ── */}
      {qrDataUrl && (
        <div className={styles.qrOverlay} onClick={() => setQrDataUrl(null)}>
          <div className={styles.qrModal} onClick={e => e.stopPropagation()}>
            <h3 className={styles.qrTitle}>Venue Seat Finder</h3>
            <p className={styles.qrHint}>Print this for the venue entrance. Guests scan it to find their table.</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrDataUrl} alt="QR code linking to the seat finder" className={styles.qrImg} />
            <a className={styles.qrUrl} href={seatingUrl} target="_blank" rel="noopener noreferrer">{seatingUrl}</a>
            <div className={styles.qrActions}>
              <a className={styles.smallBtn} href={qrDataUrl} download="venue-seat-finder-qr.png">Download PNG</a>
              <button className={styles.smallBtnGhost} onClick={() => setQrDataUrl(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
