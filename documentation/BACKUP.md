# Backup & Restore

The Supabase **free tier has no automatic backups and no point-in-time recovery**.
A manual dump is the entire safety net.

Once RSVPs start arriving, the guest list holds data that exists nowhere else —
names, contact details, dietary notes and seating that were typed in by hand or
submitted by guests. Losing the database means asking everyone again.

**Take one before invites go out, and again once most RSVPs are in.**

---

## 1. The quick one (30 seconds, no tooling)

Enough to survive a bad afternoon, though not a true restore.

- **Admin → Guests → Export CSV** — guests and their party members
- **Supabase → Table Editor**, per table, ⋯ → *Export data as CSV* for
  `seating_tables`, `seat_assignments`, `vendors`, `wedding_info`

Store it off the machine that made it.

---

## 2. The proper one (~5 minutes)

Produces a restorable SQL dump. Requires **Docker running** — the Supabase CLI
runs `pg_dump` in a container matching the server's Postgres major version. A
locally installed `pg_dump` of a different version simply refuses.

### Get the connection string

Supabase dashboard → **Connect** (top bar, beside the project name) →
**Connection String**.

- **Direct connection** (`db.<ref>.supabase.co:5432`) is IPv6-only. Try it first.
- If it fails with `could not translate host name` or `network is unreachable`,
  use **Session pooler** instead — `postgres.<ref>@aws-0-<region>.pooler.supabase.com:5432`.
- **Do not use the Transaction pooler (port 6543).** It does not support the
  prepared statements `pg_dump` relies on, and the dump fails partway through.

The URI contains `[YOUR-PASSWORD]` as a literal placeholder. If the password is
unknown, reset it at **Project Settings → Database → Database password**. Safe
for the live site: the app authenticates with API keys, not this password — only
direct Postgres tools use it.

### Run the dump

Keep the connection string in a file rather than typing it inline, so it stays
out of shell history:

```bash
mkdir -p ~/wedding-backups && chmod 700 ~/wedding-backups
cd ~/wedding-backups

# once — paste the URI, then lock the file down
printf '%s' 'postgresql://postgres:PASSWORD@db.<ref>.supabase.co:5432/postgres' > .dburl
chmod 600 .dburl

STAMP=$(date +%Y-%m-%d)
npx --yes supabase db dump --db-url "$(cat .dburl)" -f "schema_$STAMP.sql"
npx --yes supabase db dump --db-url "$(cat .dburl)" -f "data_$STAMP.sql" --data-only --schema public
```

`data_*.sql` is the one that matters. The schema also lives in git as
`wedding-website/supabase/schema.sql`.

---

## ⚠️ `--schema public` is not optional

**`supabase db dump --data-only` excludes the `public` schema by default.**

Without it the command still prints `Dumped schema to data_2026-08-10.sql` and
writes a plausible 110 KB file — containing only the `auth` schema, and **not one
row of guest data**. Nothing indicates a problem. You would discover it at the
exact moment the backup was needed.

This is why the verification below is part of the procedure and not an optional
extra.

---

## 3. Verify it (always)

Never trust the success message. Count what actually landed in the file:

```bash
cd ~/wedding-backups
python3 - <<'EOF'
import re, sys, glob, os
files = sorted(glob.glob('data_*.sql'))
if not files:
    sys.exit('no data_*.sql found in this directory')
path = files[-1]
txt = open(path, encoding='utf-8', errors='replace').read()
blocks = re.findall(r'^INSERT INTO "?\w+"?\."?(\w+)"?[^\n]*\n(.*?;)\s*$', txt, re.S | re.M)
print(f'{path}  ({round(os.path.getsize(path)/1024)} KB)\n')
if not blocks:
    sys.exit('!! NO TABLE DATA - the dump is empty, do not rely on it')
for table, body in blocks:
    rows = len(re.findall(r'^\s*\(', body, re.M))
    print(f'  {table:20s} {rows:>5} rows')
EOF
```

Every table you expect should be listed with a plausible row count. The CLI emits
one multi-row `INSERT` per table, so counting `INSERT` statements gives you the
number of tables, not the number of rows — count the value tuples, as above.

For a reference point, a healthy dump looked like:

```
  guests                 105 rows
  guest_members           46 rows
  seating_tables           5 rows
  seat_assignments        18 rows
  vendors                  1 rows
  wedding_info            21 rows
```

---

## 3b. Exporting the guest list as re-importable CSV

For spreadsheet edits or rebuilding into a fresh project — **not** for repairing a
live list. Run `wedding-website/supabase/snippets/export-import-format.sql` in the
Supabase SQL editor and use *Download CSV* on the results. Its columns and value
formats match the importer, so the file feeds straight back into
**Admin → Guests → Import**.

**Re-importing INSERTs new guests with new invite tokens; it does not update
existing rows.** Running it against a list that still holds those guests gives you
duplicates, and the QR codes already sent keep pointing at the original records.
Clear the list first, or import into an empty project.

Verified by round-trip: 105 exported rows parsed back through the importer's own
validator with zero errors, restoring 42 party members and 4 table assignments.

---

## 4. Restore

```bash
psql "<connection-string>" -f ~/wedding-backups/data_2026-08-10.sql
```

Into an empty database, apply `schema_*.sql` first. Restoring data over rows that
already exist will fail on primary keys — clear the tables first, or restore into
a fresh project and re-point `NEXT_PUBLIC_SUPABASE_URL`.

---

## Handling the files

- **Keep dumps outside the repository.** They contain guest names, emails and
  phone numbers. `.gitignore` has no `*.sql` rule, and `supabase/*.sql` is
  tracked deliberately, so a dump saved into the project would be committed and
  pushed to GitHub. `~/wedding-backups` is outside it.
- **An `auth` schema dump is the sensitive one.** It holds bcrypt password hashes
  and session tokens for the admin accounts. Only keep it if you want to restore
  logins; the guest data does not depend on it.
- **Rotate the database password** if it has been pasted into a chat, a ticket,
  or a shared terminal, and delete `.dburl` afterwards.

---

## When to take one

| Moment | Why |
|---|---|
| Before invites go out | The guest list has been typed in by hand and exists nowhere else |
| Once most RSVPs are in | Responses, dietary notes and headcounts cannot be reconstructed |
| Before any schema migration | A bad `ALTER` is much easier to undo with a dump on disk |
| The week of the wedding | Seating is finalised and the day depends on it |
