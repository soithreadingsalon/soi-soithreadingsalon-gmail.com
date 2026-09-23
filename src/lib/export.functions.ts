import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { EXPORT_SCHEMA_SQL, EXPORT_TABLES } from "./export-schema";

const PAGE = 1000;

function sqlValue(v: unknown): string {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "NULL";
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "object") return `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
  return `'${String(v).replace(/'/g, "''")}'`;
}

function quoteIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data: isAdmin } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (!isAdmin) throw new Error("Forbidden");
}

/** Row counts per table, shown on the export page before downloading. */
export const getExportCounts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const counts: { table: string; count: number }[] = [];
    for (const { table } of EXPORT_TABLES) {
      const { count, error } = await supabaseAdmin
        .from(table as any)
        .select("*", { count: "exact", head: true });
      if (error) throw new Error(`Could not count ${table}: ${error.message}`);
      counts.push({ table, count: count ?? 0 });
    }
    return { counts };
  });

/** Full SQL dump (schema + data) of the public schema. */
export const exportDatabase = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const parts: string[] = [];
    parts.push(`-- Generated ${new Date().toISOString()}`);
    parts.push(EXPORT_SCHEMA_SQL);
    parts.push("\n-- ============================================================\n-- DATA\n-- ============================================================\n");

    let totalRows = 0;

    for (const { table, pk } of EXPORT_TABLES) {
      parts.push(`\n-- ---------- ${table} ----------`);
      let from = 0;
      let wrote = 0;

      for (;;) {
        const { data, error } = await supabaseAdmin
          .from(table as any)
          .select("*")
          .order(pk as any, { ascending: true })
          .range(from, from + PAGE - 1);
        if (error) throw new Error(`Could not read ${table}: ${error.message}`);
        const rows = (data ?? []) as unknown as Record<string, unknown>[];
        if (rows.length === 0) break;

        const cols = Object.keys(rows[0]!);
        const colList = cols.map(quoteIdent).join(", ");
        const values = rows
          .map((r) => `  (${cols.map((c) => sqlValue(r[c])).join(", ")})`)
          .join(",\n");
        parts.push(
          `INSERT INTO public.${quoteIdent(table)} (${colList}) VALUES\n${values}\nON CONFLICT DO NOTHING;`,
        );

        wrote += rows.length;
        if (rows.length < PAGE) break;
        from += PAGE;
      }

      if (wrote === 0) parts.push(`-- (no rows)`);
      totalRows += wrote;
    }

    parts.push("\n-- End of export\n");

    return {
      filename: `soi-export-${new Date().toISOString().slice(0, 10)}.sql`,
      sql: parts.join("\n"),
      totalRows,
    };
  });
