# Sample guest-import CSVs

Use these to exercise **Admin → Guest Management → Import CSV** by hand. They're
also parsed by `tests/unit/guest-import-fixtures.test.ts`, so if a validation
rule changes the test fails and these files get updated with it.

> Importing `guests-valid.csv` or the valid rows of `guests-mixed.csv` **creates
> real guests**. Use a test database, or delete them afterwards.

| File | What it exercises |
|:-----|:------------------|
| `guests-valid.csv` | 3 clean rows — the "✓ All rows look good" state. |
| `guests-mixed.csv` | 10 rows: 6 import, 4 skipped, 5 carry warnings. Covers every rule. |
| `guests-all-errors.csv` | 2 unusable rows — the "Nothing to import" state (confirm button disabled). |

## What `guests-mixed.csv` checks

| Row | Guest | Expected |
|:----|:------|:---------|
| 1 | Alex Smith | ✅ clean (party of 3 = guest + 2 named members) |
| 2 | *(blank)* Brown | ❌ missing first name |
| 3 | Casey Jones | ❌ party size 2 < 3 people listed |
| 4 | Alex Smith | ❌ duplicate of row 1 |
| 5 | Dana Patel | ❌ party size `two` isn't a number |
| 6 | Erin Wong | ⚠️ email `not-an-email` |
| 7 | Finn Alvarez | ⚠️ deadline `next week` unparseable (dropped on import) |
| 8 | Gita Rao | ⚠️ `ceremony_invited: maybe` → treated as No |
| 9 | Hana Kim | ⚠️ table `Table 42` will be created |
| 10 | Ivan Cruz | ⚠️ no party size → defaults to 1 |

Row 9's warning only appears when `Table 42` doesn't already exist; rows 1–3 of
`guests-valid.csv` assume `Table 1` and `Table 2` do.
