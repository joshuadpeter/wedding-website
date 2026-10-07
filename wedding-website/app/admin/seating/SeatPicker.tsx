'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { SeatTable } from './SeatingManager';
import styles from './seating.module.css';

/**
 * Click-to-seat popover: choose a table by typing its name/number or clicking it,
 * so a far-away table never has to be reached by dragging. Anchored to the
 * clicked chip; closes on Escape, an outside click, or when the board scrolls.
 */
export default function SeatPicker({
  anchor, title, subtitle, tables, occupancy, incomingFor, currentTableId, canUnseat, onPick, onClose,
}: {
  anchor: DOMRect;
  title: string;
  subtitle?: string;
  tables: SeatTable[];
  occupancy: Record<string, number>;
  /** How many of the people being moved would newly arrive at this table. */
  incomingFor: (tableId: string) => number;
  /** Set when everyone being moved already sits at the same table. */
  currentTableId: string | null;
  canUnseat: boolean;
  onPick: (tableId: string | null) => void;
  onClose: () => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  // Rank: exact name, then a whole-word match ("4" → "Table 4" before "Table 14"),
  // then prefix, then anywhere; ties keep the board's table order.
  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rank = (name: string) => {
      const n = name.toLowerCase();
      if (!q) return 0;
      if (n === q) return 0;
      if (n.split(/[^a-z0-9]+/).includes(q)) return 1;
      if (n.startsWith(q)) return 2;
      return n.includes(q) ? 3 : -1;
    };
    return tables
      .map((t, i) => ({ t, i, r: rank(t.name) }))
      .filter(o => o.r >= 0)
      .sort((a, b) => a.r - b.r || a.i - b.i)
      .map(({ t }) => {
        const space = t.capacity - (occupancy[t.id] || 0);
        const need = incomingFor(t.id);
        const current = t.id === currentTableId;
        return { t, space, current, ok: !current && need > 0 && need <= space };
      });
  }, [query, tables, occupancy, incomingFor, currentTableId]);

  // The highlighted row, tracked by table id so it survives re-ranking; falls
  // back to the best available match (e.g. after typing).
  const [activeId, setActiveId] = useState<string | null>(null);
  const firstOk = options.findIndex(o => o.ok);
  const picked = options.findIndex(o => o.ok && o.t.id === activeId);
  const active = picked >= 0 ? picked : firstOk;

  // Place below the anchor, flipping above when there's no room; keep on-screen.
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const { offsetWidth: w, offsetHeight: h } = el;
    const gap = 6, edge = 8;
    let top = anchor.bottom + gap;
    if (top + h > window.innerHeight - edge) top = Math.max(edge, anchor.top - h - gap);
    const left = Math.min(Math.max(edge, anchor.left), window.innerWidth - w - edge);
    setPos({ top, left });
  }, [anchor]);

  useEffect(() => {
    const inside = (e: Event) => !!boxRef.current?.contains(e.target as Node);
    const onDown = (e: MouseEvent) => { if (!inside(e)) onClose(); };
    const onScroll = (e: Event) => { if (!inside(e)) onClose(); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onClose);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onClose);
    };
  }, [onClose]);

  const step = (dir: 1 | -1) => {
    if (firstOk < 0) return;
    let i = active;
    do { i = (i + dir + options.length) % options.length; } while (!options[i].ok);
    setActiveId(options[i].t.id);
    document.getElementById(`seat-opt-${options[i].t.id}`)?.scrollIntoView({ block: 'nearest' });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); step(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      const o = options[active];
      if (o?.ok) onPick(o.t.id);
    }
  };

  const note = (o: (typeof options)[number]) => {
    if (o.current) return 'Current table';
    if (o.space <= 0) return 'Full';
    if (!o.ok) return `Only ${o.space} ${o.space === 1 ? 'seat' : 'seats'} left`;
    return null;
  };

  return (
    <div
      ref={boxRef}
      className={styles.picker}
      // First render sits below the anchor (visible, so autoFocus works); the
      // layout effect corrects it before paint.
      style={pos ?? { top: anchor.bottom + 6, left: anchor.left }}
      role="dialog"
      aria-label={`Choose a table for ${title}`}
      onKeyDown={onKeyDown}
    >
      <div className={styles.pickerHead}>
        <span className={styles.pickerTitle}>{title}</span>
        {subtitle && <span className={styles.pickerSub}>{subtitle}</span>}
      </div>
      <input
        autoFocus
        className={styles.pickerInput}
        placeholder="Type a table name or number"
        value={query}
        onChange={e => { setQuery(e.target.value); setActiveId(null); }}
        role="combobox"
        aria-expanded="true"
        aria-controls="seat-picker-list"
        aria-activedescendant={options[active] ? `seat-opt-${options[active].t.id}` : undefined}
      />
      <ul id="seat-picker-list" className={styles.pickerList} role="listbox">
        {options.length === 0 ? (
          <li className={styles.pickerEmpty}>
            {tables.length === 0 ? 'No tables yet. Add one with “Manage tables”.' : `No table matches “${query.trim()}”.`}
          </li>
        ) : options.map((o, i) => (
          <li
            key={o.t.id}
            id={`seat-opt-${o.t.id}`}
            role="option"
            aria-selected={i === active}
            aria-disabled={!o.ok}
            className={`${styles.pickerOpt} ${i === active ? styles.pickerOptActive : ''} ${o.ok ? '' : styles.pickerOptOff}`}
            onMouseEnter={() => { if (o.ok) setActiveId(o.t.id); }}
            onClick={() => { if (o.ok) onPick(o.t.id); }}
          >
            <span className={styles.pickerOptName}>{o.t.name}</span>
            {note(o) && <span className={styles.pickerNote}>{note(o)}</span>}
            <span className={styles.pickerOcc}>{occupancy[o.t.id] || 0}/{o.t.capacity}</span>
          </li>
        ))}
      </ul>
      {canUnseat && (
        <button type="button" className={styles.pickerUnseat} onClick={() => onPick(null)}>
          Move back to “To be seated”
        </button>
      )}
    </div>
  );
}
