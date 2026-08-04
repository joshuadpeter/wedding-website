'use client';

import { useMemo, useState } from 'react';
import styles from './seating-public.module.css';

export type FinderPerson = { name: string; tableId: string };
export type FinderTable = { id: string; name: string; people: { name: string }[] };

export default function SeatFinder({
  tables,
  totalSeated,
}: {
  tables: FinderTable[];
  totalSeated: number;
}) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  // When searching, surface the matching people and which table they're at.
  const matches = useMemo(() => {
    if (!q) return [];
    const out: { name: string; tableName: string }[] = [];
    for (const t of tables) {
      for (const p of t.people) {
        if (p.name.toLowerCase().includes(q)) {
          out.push({ name: p.name, tableName: t.name });
        }
      }
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }, [q, tables]);

  return (
    <div>
      <div className={styles.searchWrap}>
        <input
          type="search"
          className={styles.search}
          placeholder="Type your name…"
          value={query}
          onChange={e => setQuery(e.target.value)}
          autoComplete="off"
          autoCapitalize="words"
          aria-label="Search for your name"
        />
      </div>

      {q ? (
        <section className={styles.results} aria-live="polite">
          {matches.length === 0 ? (
            <p className={styles.noMatch}>
              No match for “{query}”. Check the spelling, or browse the full list below.
            </p>
          ) : (
            <ul className={styles.matchList}>
              {matches.map((m, i) => (
                <li key={`${m.name}-${i}`} className={styles.matchCard}>
                  <span className={styles.matchName}>{m.name}</span>
                  <span className={styles.matchTable}>{m.tableName}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <>
          <p className={styles.countLine}>
            {totalSeated} {totalSeated === 1 ? 'guest' : 'guests'} across {tables.length}{' '}
            {tables.length === 1 ? 'table' : 'tables'}
          </p>
          <div className={styles.tableGrid}>
            {tables.map(t => (
              <section key={t.id} className={styles.tableCard}>
                <h2 className={styles.tableName}>{t.name}</h2>
                <ul className={styles.peopleList}>
                  {t.people.map((p, i) => (
                    <li key={`${p.name}-${i}`}>{p.name}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
