-- Export the guest list in the CSV import-template format.
--
-- Run in the Supabase SQL editor, then use "Download CSV" on the results.
-- The column names and value formats match what the importer expects, so the
-- file can be fed straight back into Admin -> Guests -> Import.
--
-- IMPORTANT: re-importing INSERTS new guests with NEW invite tokens. It does
-- not update existing rows. Use this to rebuild into an empty project or after
-- clearing the list -- never to "repair" a live list, or you will get duplicates
-- and the QR codes already sent will point at the old records.
-- For real disaster recovery use the pg_dump (see documentation/BACKUP.md).

with m as (
  select
    guest_id,
    first_name,
    last_name,
    row_number() over (partition by guest_id order by sort_order, created_at) as rn
  from public.guest_members
  where is_active is not false
),
t as (
  -- The party-level table, taken from the primary guest's own seat assignment.
  select sa.guest_id, st.name
  from public.seat_assignments sa
  join public.seating_tables st on st.id = sa.table_id
  where sa.guest_id is not null
)
select
  g.first_name,
  g.last_name,
  coalesce(g.email, '')                                     as email,
  g.party_size,
  case when g.ceremony_invited then 'yes' else 'no' end     as ceremony_invited,
  case when g.printed_invite  then 'yes' else 'no' end      as printed_invite,
  coalesce(g.tag, '')                                       as tag,
  coalesce(to_char(g.token_expires_at, 'YYYY-MM-DD'), '')   as rsvp_deadline,
  coalesce(max(t.name), '')                                 as "table",
  coalesce(max(case when m.rn = 1 then m.first_name end), '') as member_1_first_name,
  coalesce(max(case when m.rn = 1 then m.last_name  end), '') as member_1_last_name,
  coalesce(max(case when m.rn = 2 then m.first_name end), '') as member_2_first_name,
  coalesce(max(case when m.rn = 2 then m.last_name  end), '') as member_2_last_name,
  coalesce(max(case when m.rn = 3 then m.first_name end), '') as member_3_first_name,
  coalesce(max(case when m.rn = 3 then m.last_name  end), '') as member_3_last_name,
  coalesce(max(case when m.rn = 4 then m.first_name end), '') as member_4_first_name,
  coalesce(max(case when m.rn = 4 then m.last_name  end), '') as member_4_last_name,
  coalesce(max(case when m.rn = 5 then m.first_name end), '') as member_5_first_name,
  coalesce(max(case when m.rn = 5 then m.last_name  end), '') as member_5_last_name,
  coalesce(max(case when m.rn = 6 then m.first_name end), '') as member_6_first_name,
  coalesce(max(case when m.rn = 6 then m.last_name  end), '') as member_6_last_name,
  coalesce(max(case when m.rn = 7 then m.first_name end), '') as member_7_first_name,
  coalesce(max(case when m.rn = 7 then m.last_name  end), '') as member_7_last_name,
  coalesce(max(case when m.rn = 8 then m.first_name end), '') as member_8_first_name,
  coalesce(max(case when m.rn = 8 then m.last_name  end), '') as member_8_last_name
from public.guests g
left join m on m.guest_id = g.id
left join t on t.guest_id = g.id
where g.is_active is not false
group by g.id
order by g.last_name, g.first_name;
