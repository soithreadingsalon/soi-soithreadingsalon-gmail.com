import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { AdminPage } from "@/components/AdminPage";
import { Button } from "@/components/ui/button";
import { exportDatabase, getExportCounts } from "@/lib/export.functions";

export const Route = createFileRoute("/soi/export")({ component: ExportData });

const LABELS: Record<string, string> = {
  user_roles: "Admin roles",
  site_settings: "Site settings",
  services: "Services",
  offers: "Offers",
  gallery: "Gallery",
  appointments: "Appointments",
  appointments_deleted: "Deleted appointments (backup)",
  inquiries: "Inquiries",
  page_views: "Page views",
};

function ExportData() {
  const [counts, setCounts] = useState<{ table: string; count: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const countsFn = useServerFn(getExportCounts);
  const exportFn = useServerFn(exportDatabase);

  useEffect(() => {
    countsFn({})
      .then((r) => setCounts(r.counts))
      .catch((e) => toast.error(e instanceof Error ? e.message : "Could not load counts"))
      .finally(() => setLoading(false));
  }, [countsFn]);

  const download = async () => {
    setBusy(true);
    try {
      const res = await exportFn({});
      const blob = new Blob([res.sql], { type: "application/sql" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${res.totalRows.toLocaleString()} records`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusy(false);
    }
  };

  const total = counts.reduce((s, c) => s + c.count, 0);

  return (
    <AdminPage
      title="Export data"
      subtitle="Download every record as a single SQL file you can import into another database."
      actions={
        <Button onClick={download} disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          {busy ? "Preparing" : "Download SQL export"}
        </Button>
      }
    >
      <div className="rounded-lg border border-border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-muted-foreground">
              <th className="px-4 py-3 font-medium">Section</th>
              <th className="px-4 py-3 font-medium text-right">Records</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={2} className="px-4 py-6 text-muted-foreground">
                  Loading counts...
                </td>
              </tr>
            )}
            {!loading &&
              counts.map((c) => (
                <tr key={c.table} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">{LABELS[c.table] ?? c.table}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{c.count.toLocaleString()}</td>
                </tr>
              ))}
            {!loading && counts.length > 0 && (
              <tr className="font-medium">
                <td className="px-4 py-3">Total</td>
                <td className="px-4 py-3 text-right tabular-nums">{total.toLocaleString()}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="mt-6 text-sm text-muted-foreground max-w-2xl">
        The file includes the table structure, all records, access rules and helper functions, so it
        can be imported into an empty database. Staff login accounts are stored separately and are
        not part of the file; re-create the admin logins in the new database first, then the admin
        role records will match up.
      </p>
      <p className="mt-3 text-sm text-muted-foreground max-w-2xl">
        Photos for the Gallery and Offers are not inside the file. The file creates the empty image
        folders, and existing photo links keep loading from this site. If you move away fully,
        re-upload the photos from the admin Gallery and Offers pages in the new site.
      </p>
    </AdminPage>
  );
}
