import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../auth";
import { adminApi } from "../api";
import { ErrorBanner, PageHeader } from "../components/RemoteTable";

type Insights = {
  activeRidesByStatus: Record<string, number>;
  driverKycByStatus: Record<string, number>;
  pendingDriverRegistrations: number;
  supportCasesByStatus: Record<string, number>;
  supportCasesBySource: Record<string, number>;
  backup?: BackupStatus | null;
  yesterday?: DaySummary | null;
};
type BackupStatus = {
  configured: boolean; enabled: boolean; hourKigali: number; nextRunAt: string;
  last: null | { date: string; status: "running" | "sent" | "failed"; trigger: string; attempts: number; finishedAt: string | null; collections: number; documents: number; sizeBytes: number; parts: number; recipients: number; error: string };
};
type DaySummary = { date: string; newPassengers: number; newDrivers: number; ridesCompleted: number; rideValue: number; movesRequested: number; totalUsers: number };
const kigali = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { timeZone: "Africa/Kigali", dateStyle: "medium", timeStyle: "short" }) : "—");
const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;

function YesterdayCard({ day }: { day: DaySummary }) {
  const items: [string, string | number][] = [["New passengers", day.newPassengers], ["New drivers", day.newDrivers], ["Rides completed", day.ridesCompleted], ["Ride value", `${Math.round(day.rideValue).toLocaleString("en-US")} RWF`], ["House moves requested", day.movesRequested], ["All accounts", day.totalUsers]];
  return <article className="rounded-2xl border border-white/10 bg-panel p-5">
    <h2 className="font-semibold">Yesterday <span className="text-sm font-normal text-slate-400">{day.date} · Kigali</span></h2>
    <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">{items.map(([key, value]) => <div key={key}><dt className="text-sm text-slate-400">{key}</dt><dd className="text-xl font-semibold">{value}</dd></div>)}</dl>
  </article>;
}

function BackupCard({ backup, canRun, onDone }: { backup: BackupStatus; canRun: boolean; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const last = backup.last;
  const tone = !last ? "text-slate-400" : last.status === "sent" ? "text-lime" : last.status === "failed" ? "text-red-400" : "text-amber-300";
  const run = async () => {
    setBusy(true); setNote("");
    try { const res = await adminApi.runBackup(); setNote(res.data?.message || "Backup started."); setTimeout(onDone, 8000); }
    catch (error) { setNote(axios.isAxiosError(error) ? String(error.response?.data?.message || error.message) : "Could not start the backup."); }
    finally { setBusy(false); }
  };
  return <article className="rounded-2xl border border-white/10 bg-panel p-5">
    <h2 className="font-semibold">Daily backup <span className={`text-sm font-normal ${tone}`}>{last ? `${last.status} · ${last.date}` : "not run yet"}</span></h2>
    {!backup.configured ? <p className="mt-3 text-sm text-amber-300">Not set up: add BACKUP_EMAIL_TO and BACKUP_PASSPHRASE on the server.</p> : null}
    {!backup.enabled ? <p className="mt-3 text-sm text-amber-300">The daily schedule is turned off (BACKUP_ENABLED=false).</p> : null}
    {last?.status === "failed" ? <p className="mt-3 text-sm text-red-400">{last.error}</p> : null}
    <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
      <div><dt className="text-sm text-slate-400">Last sent</dt><dd className="font-semibold">{last?.status === "sent" ? kigali(last.finishedAt) : "—"}</dd></div>
      <div><dt className="text-sm text-slate-400">Next</dt><dd className="font-semibold">{kigali(backup.nextRunAt)}</dd></div>
      <div><dt className="text-sm text-slate-400">Records</dt><dd className="font-semibold">{last?.documents ? last.documents.toLocaleString("en-US") : "—"}</dd></div>
      <div><dt className="text-sm text-slate-400">Size (encrypted)</dt><dd className="font-semibold">{last?.sizeBytes ? megabytes(last.sizeBytes) : "—"}</dd></div>
      <div><dt className="text-sm text-slate-400">Emails</dt><dd className="font-semibold">{last?.parts ? `${last.parts} to ${last.recipients} ${last.recipients === 1 ? "person" : "people"}` : "—"}</dd></div>
      <div><dt className="text-sm text-slate-400">Collections</dt><dd className="font-semibold">{last?.collections || "—"}</dd></div>
    </dl>
    {canRun ? <button type="button" disabled={busy || last?.status === "running"} onClick={() => void run()} className="mt-4 rounded-xl border border-white/10 px-4 py-2 text-sm disabled:opacity-50">{busy ? "Starting…" : "Send backup now"}</button> : null}
    {note ? <p role="status" className="mt-2 text-sm text-slate-300">{note}</p> : null}
  </article>;
}
const label = (key: string) => key.replace(/([A-Z_])/g, " $1").replaceAll("_", " ");
const count = (items: Record<string, number>) => Object.values(items).reduce((sum, value) => sum + value, 0);

export function OverviewPage() {
  const { can } = useAuth();
  const analyticsAllowed = can("analytics:view");
  const requestVersion = useRef(0);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [data, setData] = useState<Record<string, unknown>>({});
  const [insights, setInsights] = useState<Insights | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const version = ++requestVersion.current;
    if (!analyticsAllowed) { setData({}); setInsights(null); setUpdatedAt(null); setLoading(false); setError(""); return; }
    setLoading(true);
    setError("");
    const [stats, operations] = await Promise.allSettled([adminApi.stats(), adminApi.operationsInsights()]);
    if (version !== requestVersion.current) return;
    if (stats.status === "rejected") setData({});
    if (operations.status === "rejected") setInsights(null);
    if (stats.status === "fulfilled") setData(stats.value.data.data || stats.value.data || {});
    if (operations.status === "fulfilled") setInsights(operations.value.data.data);
    if (stats.status === "rejected" || operations.status === "rejected") {
      const failure = stats.status === "rejected" ? stats.reason : operations.status === "rejected" ? operations.reason : null;
      setError(axios.isAxiosError(failure) ? String(failure.response?.data?.message || failure.message) : "Some live statistics are unavailable.");
    }
    setUpdatedAt(new Date());
    setLoading(false);
  }, [analyticsAllowed]);
  useEffect(() => { void load(); return () => { requestVersion.current++; }; }, [load]);
  const groups = insights ? [
    ["Active rides", insights.activeRidesByStatus, "/rides", "ride:view"],
    ["Open support cases", insights.supportCasesByStatus, "/support", "support:view"],
    ["Requests by source", insights.supportCasesBySource, "/support", "support:view"],
    ["Driver KYC review", insights.driverKycByStatus, "/kyc", "kyc:view"],
  ] as const : [];
  if (!analyticsAllowed) return <section><PageHeader title="Operations overview" description="Analytics access is required to view platform statistics." /><p className="text-slate-400">Use the available navigation pages for your assigned work. Ask an authorized administrator to assign analytics access if needed.</p></section>;
  return <section>
    <PageHeader title="Operations overview" description="Live platform statistics and work awaiting staff review." action={<button disabled={loading} onClick={() => void load()} className="rounded-xl border border-white/10 px-4 py-2">Refresh</button>} />
    {error ? <ErrorBanner message={error} retry={load} /> : null}
    {updatedAt ? <p role="status" className="mb-4 text-sm text-slate-400">Last refresh attempt: {updatedAt.toLocaleTimeString()}{error ? " · some data unavailable" : ""}</p> : null}
    {loading ? <p className="text-slate-400">Loading live statistics…</p> : null}
    {insights?.yesterday || insights?.backup ? <div className="mb-6 grid gap-4 lg:grid-cols-2">
      {insights.yesterday ? <YesterdayCard day={insights.yesterday} /> : null}
      {insights.backup ? <BackupCard backup={insights.backup} canRun={can("settings:general")} onDone={() => void load()} /> : null}
    </div> : null}
    {insights ? <div className="mb-6 rounded-2xl border border-white/10 bg-panel p-5"><p className="text-sm text-slate-400">Pending driver registrations</p><p className="mt-2 text-3xl font-semibold">{insights.pendingDriverRegistrations}</p>{can("registration:view") && can("user:view") ? <Link className="text-sm text-lime" to="/registrations">Review registrations</Link> : null}</div> : null}
    <div className="grid gap-4 md:grid-cols-2">
      {groups.map(([title, values, destination, permission]) => <article key={title} className="rounded-2xl border border-white/10 bg-panel p-5">
        <h2 className="font-semibold">{title} <span className="text-lime">{count(values)}</span></h2>
        <dl className="mt-4 grid grid-cols-2 gap-3">{Object.entries(values).map(([key, value]) => <div key={key}><dt className="text-sm capitalize text-slate-400">{label(key)}</dt><dd className="text-xl font-semibold">{value}</dd></div>)}</dl>
        {!Object.keys(values).length ? <p className="mt-3 text-sm text-slate-400">No items awaiting action.</p> : null}
        {can(permission) ? <Link className="mt-4 inline-block text-sm text-lime" to={destination}>Open queue</Link> : <p className="mt-4 text-sm text-slate-400">Queue access is not assigned to your account.</p>}
      </article>)}
    </div>
    <h2 className="mb-4 mt-8 text-lg font-semibold">Platform totals</h2>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Object.entries(data).map(([key, value]) => <div key={key} className="rounded-2xl border border-white/10 bg-panel p-5"><div className="text-sm capitalize text-slate-400">{label(key)}</div><div className="mt-5 break-words text-2xl font-semibold">{typeof value === "object" ? JSON.stringify(value) : String(value)}</div></div>)}</div>
  </section>;
}
