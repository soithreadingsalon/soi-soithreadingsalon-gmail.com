# Admin data export

Add a new "Export data" page in the admin area that downloads every table's data
as a single SQL file you can import into another database.

## What you get

- A new sidebar item under Configuration: **Export data**.
- One button: "Download SQL export". It builds the file on the server and saves
  it to your computer as `soi-export-YYYY-MM-DD.sql`.
- The page lists each table with its current row count so you can confirm the
  export looks right before downloading.

## What is included

Everything, as chosen: appointments, deleted appointment backups, inquiries,
services, offers, gallery, site settings, page views, and admin role records.

## What the file contains

- Table creation statements (so the target database can be empty).
- All rows as INSERT statements, with values safely escaped.
- Access rules (row security policies, grants) and the helper functions the app
  uses, so the imported copy behaves the same.
- `ON CONFLICT DO NOTHING` on inserts, so re-running it will not duplicate rows.
- Import order respects relationships (roles before dependent rows).

Admin role records reference user accounts, which live in a separate part of the
database that cannot be copied this way. Those rows are still exported, and a
comment at the top of the file explains that the matching admin logins must be
re-created in the destination project first.

## Technical notes

- New server function `exportDatabase` in `src/lib/export.functions.ts`, guarded
  by `requireSupabaseAuth` plus an admin role check, using the admin client
  loaded inside the handler.
- Rows are read in pages (1000 at a time) so large tables export fully.
- Values are serialized by type: NULL, numbers, booleans, quoted/escaped text,
  ISO timestamps, and JSON where applicable.
- DDL is written as static, reviewed SQL matching the current schema (tables,
  the `app_role` enum, `has_role`, `get_public_hours`, `get_taken_slots`,
  grants and policies), kept in one module next to the export function.
- New route `src/routes/soi.export.tsx` with the count table and download
  button; it triggers a client-side Blob download of the returned text.
- `AppSidebar.tsx` gains the new nav entry and its route type.
