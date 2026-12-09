import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { BarChart3, CalendarDays, Car, ChevronLeft, ChevronRight, Database, FileCheck2, Gauge, Info, Landmark, LifeBuoy, Lock, MapPin, Share2, ShieldAlert, Users, Wallet } from "lucide-react";
import { Bars, Card, DataTable, Donut, Empty, ExportButtons, FilterForm, humanize, initialFilters, Kpi, panel, Skeleton, Trend, WorkflowDiagram, type Filters } from "../components/reports/ReportUI";
const sections = [
  ["users", "Users & onboarding", "analytics:users"],
  ["rides", "Rides", "analytics:rides"],
  ["drivers", "Driver performance", "analytics:rides"],
  ["finance", "Financial analysis", "analytics:finance"],
  ["withdrawals", "Withdrawals", "analytics:finance"],
  ["referrals", "Referrals", "analytics:operations"],
  ["demand", "Demand & locations", "analytics:operations"],
  ["support", "Support & safety", "analytics:operations"],
  ["documents", "Documents & KYC", "analytics:operations"],
  ["security", "Security events", "audit:view"],
  ["quality", "Data quality", "analytics:finance"],
] as const;
export function AnalysisPage() {
  const { can, staff } = useAuth();
  const permissionKey = staff?.permissions.join("|") || "";
  const allowed = sections.filter(([, , permission]) => can(permission));
  const [section, setSection] = useState("users"),
    [filters, setFilters] = useState<Filters>(initialFilters),
    [data, setData] = useState<any>(null),
    [list, setList] = useState<any>(null),
    [page, setPage] = useState(1),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [reload, setReload] = useState(0);
  const active = allowed.some((s) => s[0] === section)
    ? section
    : allowed[0]?.[0];
  useEffect(() => {
    if (!can("analytics:view") || !active) return;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setData(null);
    setList(null);
    Promise.all([
      api.get("/reports/summary", {
        params: { ...filters, section: active },
        signal: controller.signal,
        timeout: 60000,
      }),
      api.get(`/reports/records/${active}`, {
        params: { ...filters, page },
        signal: controller.signal,
        timeout: 60000,
      }),
    ])
      .then(([summary, records]) => {
        setData(summary.data.data);
        setList(records.data.data);
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setError(
            e.response?.data?.message || "Report could not load. Please retry.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [active, filters, page, reload, permissionKey]);
  if (!can("analytics:view"))
    return (
      <div role="alert" className={panel}>
        You need analytics:view and a report-section permission. Ask an
        authorized access manager.
      </div>
    );
  const report = data?.sections?.[active || ""];
  const pick = (key: string) => {
    if (active === "users") setFilters({ ...filters, role: key });
    else if (
      ["rides", "withdrawals", "referrals", "support"].includes(active || "")
    )
      setFilters({ ...filters, status: key });
    else if (active === "security") setFilters({ ...filters, q: key });
    else if (active === "drivers") setFilters({ ...filters, q: key });
    else return;
    setPage(1);
  };
  const kpis = Object.entries(report?.cards || {});
  const arrays = report ? Object.entries(report).filter(([key, value]) => Array.isArray(value) && !["breakdown", "daily", "cells"].includes(key)) : [];
  const pickable = ["users", "rides", "drivers", "withdrawals", "referrals", "support", "security"].includes(active || "");
  const sectionLabel = allowed.find((s) => s[0] === active)?.[1] || "";
  return (
    <section className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl border border-white/[.08] bg-gradient-to-br from-[#10202f] via-panel to-ink p-6 md:p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-lime/10 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.2em] text-lime"><BarChart3 size={14} />Reports</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">{sectionLabel || "Data analysis"}</h2>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-400">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[.04] px-3 py-1"><CalendarDays size={13} />{fmtDay(filters.from)} – {fmtDay(filters.to)}</span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[.04] px-3 py-1">Kigali time</span>
              {data?.generatedAt ? <span className="inline-flex items-center gap-1.5 text-xs text-slate-500"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />Updated {new Date(data.generatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span> : null}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {active ? <ExportButtons section={active} filters={filters} /> : null}
            {can("data:access_manage") ? <Link className="flex items-center gap-1.5 rounded-xl border border-white/10 px-3 py-2 text-sm text-slate-300 hover:bg-white/5" to="/data-access"><Lock size={14} />Data access</Link> : null}
          </div>
        </div>
      </div>

      <nav aria-label="Report sections" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {allowed.map(([key, label]) => {
          const Icon = SECTION_ICONS[key] || BarChart3;
          return (
            <button key={key} aria-pressed={active === key} onClick={() => { setSection(key); setPage(1); setFilters({ ...filters, status: "", q: "", role: "" }); }}
              className={`flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-sm transition ${active === key ? "border-lime/50 bg-lime text-ink font-semibold shadow-glow" : "border-white/[.08] bg-panel/60 text-slate-400 hover:border-white/20 hover:text-white"}`}>
              <Icon size={15} />{label}
            </button>
          );
        })}
      </nav>

      {!active ? <Empty text="No report sections have been assigned to you." /> : (
        <>
          <FilterForm key={JSON.stringify(filters)} value={filters} users={active === "users"} onApply={(f) => { setFilters(f); setPage(1); }} />
          {error ? (
            <div role="alert" className="flex items-center justify-between gap-4 rounded-2xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-200">
              <span>{error}</span><button className="rounded-lg border border-red-300/30 px-3 py-1.5" onClick={() => setReload((v) => v + 1)}>Retry</button>
            </div>
          ) : null}
          {loading && !report ? (
            <div role="status" aria-label="Loading report" className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32" />)}</div>
              <div className="grid gap-4 xl:grid-cols-2"><Skeleton className="h-72" /><Skeleton className="h-72" /></div>
            </div>
          ) : null}
          {report && (
            <div className={`space-y-6 transition-opacity ${loading ? "opacity-60" : ""}`}>
              {kpis.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {kpis.map(([label, value], i) => <Kpi key={label} name={label} value={value} accent={i === 0} previous={report.previousCards && !label.includes("now") ? report.previousCards[label] ?? 0 : undefined} />)}
              </div> : null}

              {active === "users" ? (
                <Card title="Verification funnel" subtitle="Where people in this sign-up period are today">
                  <WorkflowDiagram />
                  <Bars rows={Object.entries(report.funnel || {}).filter(([key]) => key !== "_id").map(([key, count]) => ({ _id: key, count }))} label="People at each step" />
                </Card>
              ) : null}

              <div className="grid gap-5 xl:grid-cols-5">
                {report.daily ? (
                  <Card className="xl:col-span-3" title="Daily trend" subtitle="Records per day in the selected period"><Trend rows={report.daily} /></Card>
                ) : null}
                {report.breakdown ? (
                  <Card className={report.daily ? "xl:col-span-2" : "xl:col-span-3"} title={active === "demand" ? "Requests by hour (Kigali)" : "By category"} subtitle={pickable ? "Click a row to filter the detail list" : undefined}>
                    <Bars rows={report.breakdown} onPick={pickable ? pick : undefined} />
                  </Card>
                ) : null}
                {!report.daily && report.breakdown ? (
                  <Card className="xl:col-span-2" title="Share" subtitle="Biggest categories; the rest are grouped as Other"><Donut rows={report.breakdown} /></Card>
                ) : null}
              </div>

              {["finance", "withdrawals"].includes(active) && report.breakdown ? (
                <Card title="Amounts by category" subtitle="RWF"><DataTable rows={report.breakdown} /></Card>
              ) : null}

              {active === "demand" && report.cells ? (
                <Card title="Where rides are requested" subtitle="Grouped areas with at least 5 bookings; no single trip is shown">
                  <DemandMap cells={report.cells} />
                  <details className="mt-3"><summary className="cursor-pointer text-xs text-slate-500 hover:text-slate-300">Show the areas as a table</summary><div className="mt-2"><DataTable rows={report.cells.map((r: any) => ({ latitudeCell: r._id.lat, longitudeCell: r._id.lng, bookings: r.count }))} /></div></details>
                </Card>
              ) : null}

              {arrays.map(([key, rows]) => (
                <Card key={key} title={humanize(key)}>
                  <DataTable rows={rows as any[]} onRow={can("audit:view") ? (row) => { const id = String(row.userId || row._id || ""); if (/^[a-f0-9]{24}$/i.test(id)) window.location.assign(`/audit?targetType=User&targetId=${id}`); } : undefined} />
                </Card>
              ))}

              <Card title="Detail records" subtitle={`${(list?.total || 0).toLocaleString()} matching · status: ${filters.status || "all"} · ID: ${filters.q || "any"}`}
                action={<div className="flex items-center gap-2 text-sm text-slate-400">
                  <button aria-label="Previous page" disabled={page === 1 || loading} onClick={() => setPage((v) => v - 1)} className="rounded-lg border border-white/10 p-1.5 hover:bg-white/5 disabled:opacity-40"><ChevronLeft size={16} /></button>
                  <span className="tabular-nums">{page} / {Math.max(1, list?.pages || 1)}</span>
                  <button aria-label="Next page" disabled={page >= (list?.pages || 1) || loading} onClick={() => setPage((v) => v + 1)} className="rounded-lg border border-white/10 p-1.5 hover:bg-white/5 disabled:opacity-40"><ChevronRight size={16} /></button>
                </div>}>
                <DataTable rows={list?.rows || []} />
                {list?.note ? <p className="mt-2 text-xs text-slate-500">{list.note}</p> : null}
              </Card>

              <details className={`${panel} group`}>
                <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-slate-300"><Info size={15} className="text-lime" />How these numbers are counted<ChevronRight size={14} className="ml-auto transition group-open:rotate-90" /></summary>
                <p className="mt-3 text-sm text-slate-400">{report.note}</p>
                {(data.coverage || []).map((note: string) => <p key={note} className="mt-1 text-xs text-slate-500">{note}</p>)}
              </details>
            </div>
          )}
        </>
      )}
    </section>
  );
}
const fmtDay = (d: string) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "");
const SECTION_ICONS: Record<string, typeof BarChart3> = { users: Users, rides: Car, drivers: Gauge, finance: Wallet, withdrawals: Landmark, referrals: Share2, demand: MapPin, support: LifeBuoy, documents: FileCheck2, security: ShieldAlert, quality: Database };
function DemandMap({ cells }: { cells: any[] }) {
  if (!cells.length)
    return (
      <p className="text-slate-400">No cells meet the minimum of 5 bookings.</p>
    );
  const lats = cells.map((c) => c._id.lat),
    lngs = cells.map((c) => c._id.lng),
    minLat = Math.min(...lats),
    maxLat = Math.max(...lats),
    minLng = Math.min(...lngs),
    maxLng = Math.max(...lngs),
    maxCount = Math.max(...cells.map((c) => c.count));
  return (
    <svg
      viewBox="0 0 700 360"
      className="w-full rounded-xl border border-white/[.06] bg-[#0a1520]"
      role="img"
      aria-label="Pickup demand cells, longitude horizontally and latitude vertically"
    >
      <text x="20" y="25" fill="#64748b" fontSize="12">
        Latitude vs longitude · aggregated cells · no individual locations
      </text>
      {cells.map((c, i) => (
        <circle
          key={i}
          cx={
            40 + ((c._id.lng - minLng) / Math.max(0.01, maxLng - minLng)) * 620
          }
          cy={
            310 - ((c._id.lat - minLat) / Math.max(0.01, maxLat - minLat)) * 260
          }
          r={5 + Math.sqrt(c.count / maxCount) * 20}
          fill="#c8f04b"
          fillOpacity="0.55"
          stroke="#0d1824"
          strokeWidth="2"
        >
          <title>
            {c._id.lat}, {c._id.lng}: {c.count} bookings
          </title>
        </circle>
      ))}
      <text x="30" y="345" fill="#64748b" fontSize="12">
        Longitude {minLng.toFixed(2)} to {maxLng.toFixed(2)} · Latitude{" "}
        {minLat.toFixed(2)} to {maxLat.toFixed(2)}
      </text>
    </svg>
  );
}
