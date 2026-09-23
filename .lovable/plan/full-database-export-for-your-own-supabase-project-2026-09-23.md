# Full database export for your own Supabase project

Deliver one ready-to-import SQL file containing everything needed to recreate
the salon database in your own Supabase project.

## What you get

A single downloadable file `soi-full-export.sql` containing:

- **Schema**: the `app_role` enum, all 9 tables (appointments, deleted
  appointment backups, inquiries, services, offers, gallery, site settings,
  page views, admin roles) with columns, defaults, and keys.
- **Helper functions**: `has_role`, `get_public_hours`, `get_taken_slots`.
- **Access rules**: grants and row-level security policies, exactly as the
  live app uses them.
- **All data**: every row from every table as INSERT statements, safely
  escaped, in a relationship-safe order.

## How it is produced

- Generated directly from the live database using a proper dump
  (`pg_dump` of the public schema, schema + data), not hand-written SQL, so
  the output is guaranteed complete and current.
- Cleaned for portability: no owner statements and no references to
  Lovable-managed internals, so it imports cleanly into a fresh Supabase
  project via the SQL editor or `psql`.

## One caveat

Admin login accounts live in Supabase's separate `auth` system and cannot be
exported this way. After importing, re-create your admin user in the new
project (Authentication → Users), then insert that user's id into
`public.user_roles` as `superadmin`. A comment at the top of the file
reminds you of this.

## Technical notes

- Export runs in the sandbox against the live database via `SUPABASE_DB_URL`.
- File delivered to your Files area for download.
