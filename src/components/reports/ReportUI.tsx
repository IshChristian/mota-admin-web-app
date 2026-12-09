import { useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, ChevronDown, ChevronUp, FileSpreadsheet, FileText, Minus, SlidersHorizontal } from "lucide-react";
import { api } from "../../api";
import { useAuth } from "../../auth";

/* ── Design tokens ───────────────────────────────────────────────────────────
 * Single-series marks use the MOTA lime. Category charts use a fixed order of
 * eight hues validated (colour-blind separation + 3:1 contrast) on the panel
 * colour #0d1824; a ninth category folds into "Other".                        */
export const panel = "rounded-2xl border border-white/[.08] bg-panel/80 p-5 min-w-0 shadow-[0_1px_0_rgba(255,255,255,.03)_inset]";
export const field = "w-full rounded-xl border border-white/10 bg-white/[.04] px-3 py-2 text-sm text-white outline-none transition focus:border-lime/70 focus:bg-white/[.06]";
const LIME = "#c8f04b";
export const SERIES = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"];
const OTHER = "#64748b";
const fmt = (n: unknown) => (n == null || n === "" ? "—" : typeof n === "number" ? n.toLocaleString() : String(n));
const label = (v: unknown) => (v == null || v === "" ? "Unknown" : typeof v === "object" ? Object.values(v as object).join(" · ") : String(v).replaceAll("_", " "));
export const humanize = (key: string) => key.replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());

export function Card({ title, subtitle, action, children, className = "" }: { title?: string; subtitle?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <div className={`${panel} ${className}`}>
    {title ? <div className="mb-4 flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-[15px] font-semibold tracking-tight">{title}</h3>{subtitle ? <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p> : null}</div>{action}</div> : null}
    {children}
  </div>;
}

/* ── Filters ─────────────────────────────────────────────────────────────── */
export type Filters = { from: string; to: string; role: string; status: string; q: string; compare: string };
const kigaliDate = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Kigali", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
const daysAgo = (n: number) => kigaliDate(new Date(Date.now() - n * 86400000));
export const initialFilters = (): Filters => ({ from: daysAgo(29), to: kigaliDate(new Date()), role: "", status: "", q: "", compare: "false" });
const RANGES = [["Today", 0], ["7 days", 6], ["30 days", 29], ["90 days", 89], ["This year", -1]] as const;
const yearStart = () => `${kigaliDate(new Date()).slice(0, 4)}-01-01`;

export function FilterForm({ value, onApply, users = false }: { value: Filters; onApply: (f: Filters) => void; users?: boolean }) {
  const [draft, setDraft] = useState(value);
  const [more, setMore] = useState(Boolean(value.status || value.q || value.role));
  const today = kigaliDate(new Date());
  const activeRange = RANGES.find(([, d]) => draft.to === today && draft.from === (d < 0 ? yearStart() : daysAgo(d)))?.[0];
  const quick = (d: number) => { const next = { ...draft, from: d < 0 ? yearStart() : daysAgo(d), to: today }; setDraft(next); onApply(next); };
  return <form className={`${panel} space-y-4`} onSubmit={(e) => { e.preventDefault(); onApply(draft); }}>
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex flex-wrap rounded-xl border border-white/10 bg-white/[.03] p-1" role="group" aria-label="Quick date range">
        {RANGES.map(([name, d]) => <button type="button" key={name} onClick={() => quick(d)} className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${activeRange === name ? "bg-lime text-ink" : "text-slate-400 hover:text-white"}`}>{name}</button>)}
      </div>
      <div className="flex items-center gap-2 text-sm">
        <input aria-label="From (Kigali)" type="date" required value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} className={`${field} w-auto`} />
        <span className="text-slate-500">→</span>
        <input aria-label="Through (Kigali)" type="date" required value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} className={`${field} w-auto`} />
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
        <span className={`relative inline-flex h-5 w-9 items-center rounded-full transition ${draft.compare === "true" ? "bg-lime" : "bg-white/15"}`}><span className={`absolute h-4 w-4 rounded-full bg-ink transition ${draft.compare === "true" ? "left-[18px]" : "left-0.5 bg-white"}`} /></span>
        <input type="checkbox" className="sr-only" checked={draft.compare === "true"} onChange={(e) => setDraft({ ...draft, compare: String(e.target.checked) })} />
        Compare with previous period
      </label>
      <button type="button" onClick={() => setMore(!more)} className="ml-auto flex items-center gap-1.5 rounded-xl border border-white/10 px-3 py-2 text-sm text-slate-300 hover:bg-white/5"><SlidersHorizontal size={14} />More filters{more ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</button>
      <button className="rounded-xl bg-lime px-4 py-2 text-sm font-bold text-ink">Apply</button>
    </div>
    {more ? <div className="grid gap-3 border-t border-white/5 pt-4 sm:grid-cols-3">
      {users ? <label className="grid gap-1 text-xs text-slate-400">Account type
        <select value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value })} className={field}>
          <option value="">All accounts</option><option value="driver">Drivers</option><option value="client">Passengers</option><option value="agent">Agents</option>
          {["admin", "superadmin", "financial", "caller_support", "manager", "moderator"].map((role) => <option key={role} value={role}>{humanize(role)}</option>)}
        </select></label> : null}
      <label className="grid gap-1 text-xs text-slate-400">Status in detail list<input placeholder="All statuses" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })} className={field} /></label>
      <label className="grid gap-1 text-xs text-slate-400">Record or user ID<input placeholder="Any" value={draft.q} onChange={(e) => setDraft({ ...draft, q: e.target.value })} maxLength={100} className={field} /></label>
      <p className="text-xs text-slate-500 sm:col-span-3">Up to 366 days. Charts summarise the dates and account type; status and ID narrow the detail list and exports.</p>
    </div> : null}
  </form>;
}

/* ── Export ──────────────────────────────────────────────────────────────── */
export function ExportButtons({ section, filters }: { section: string; filters: Record<string, unknown> }) {
  const { can } = useAuth();
  const [busy, setBusy] = useState(""), [error, setError] = useState("");
  const allowed = can(section === "security" ? "audit:export" : "analytics:export");
  const download = async (format: string) => {
    setBusy(format); setError("");
    try {
      const response = await api.get(`/reports/export/${section}/${format}`, { params: filters, responseType: "blob", timeout: 120000 });
      const url = URL.createObjectURL(response.data);
      const a = document.createElement("a");
      a.href = url; a.download = `mota-${section}-${kigaliDate(new Date())}.${format}`; a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e: any) {
      let message = "Export failed. Please retry.";
      try { message = JSON.parse(await e.response.data.text()).message || message; } catch { /* keep default */ }
      setError(message);
    } finally { setBusy(""); }
  };
  return <div className="flex flex-col items-end gap-1">
    <div className="flex gap-2">
      {[["pdf", "PDF", FileText], ["xlsx", "Excel", FileSpreadsheet]].map(([format, name, Icon]: any) =>
        <button key={format} title={allowed ? `Export ${name}` : "Export permission is required"} disabled={!allowed || Boolean(busy)} onClick={() => void download(format)} className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[.03] px-3 py-2 text-sm text-slate-200 transition hover:border-lime/50 hover:text-lime disabled:opacity-40">
          <Icon size={15} />{busy === format ? "Preparing…" : name}
        </button>)}
    </div>
    {error ? <p role="alert" className="text-xs text-red-300">{error}</p> : null}
  </div>;
}

/* ── KPI card ────────────────────────────────────────────────────────────── */
export function Kpi({ name, value, previous, accent = false }: { name: string; value: unknown; previous?: unknown }  & { accent?: boolean }) {
  const now = Number(value), before = Number(previous);
  const hasDelta = previous !== undefined && Number.isFinite(now) && Number.isFinite(before);
  const change = hasDelta ? (before === 0 ? (now === 0 ? 0 : null) : ((now - before) / Math.abs(before)) * 100) : undefined;
  const Arrow = change == null ? ArrowUpRight : change > 0 ? ArrowUpRight : change < 0 ? ArrowDownRight : Minus;
  return <div className={`${panel} relative overflow-hidden ${accent ? "border-lime/25" : ""}`}>
    {accent ? <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-lime/10 blur-2xl" /> : null}
    <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{name}</p>
    <p className="mt-3 text-[28px] font-semibold leading-none tracking-tight tabular-nums">{value == null ? "—" : Number.isFinite(now) ? now.toLocaleString() : String(value)}</p>
    {hasDelta ? <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-400">
      <span className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-medium ${change === 0 ? "bg-white/5 text-slate-300" : "bg-white/[.06] text-white"}`}><Arrow size={13} />{change == null ? "new" : `${Math.abs(change).toFixed(change !== 0 && Math.abs(change) < 10 ? 1 : 0)}%`}</span>
      vs {before.toLocaleString()} before
    </p> : null}
  </div>;
}

/* ── Hover tooltip shared by the charts ──────────────────────────────────── */
function useTip() {
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ x: number; y: number; title: string; value: string } | null>(null);
  const show = (e: React.MouseEvent, title: string, value: string) => {
    const r = box.current?.getBoundingClientRect();
    if (r) setTip({ x: e.clientX - r.left, y: e.clientY - r.top, title, value });
  };
  const node = tip ? <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+12px)] whitespace-nowrap rounded-lg border border-white/10 bg-ink/95 px-3 py-2 text-xs shadow-xl" style={{ left: tip.x, top: tip.y }}><p className="text-slate-400">{tip.title}</p><p className="mt-0.5 font-semibold tabular-nums text-white">{tip.value}</p></div> : null;
  return { box, show, hide: () => setTip(null), node };
}

/* ── Horizontal bars (one series: lime) ──────────────────────────────────── */
export function Bars({ rows, onPick, label: what = "Count" }: { rows: any[]; onPick?: (key: string) => void; label?: string }) {
  const shown = rows.slice(0, 24);
  const max = Math.max(1, ...shown.map((r) => Number(r.count || 0)));
  const total = shown.reduce((s, r) => s + Number(r.count || 0), 0);
  const tip = useTip();
  if (!rows.length) return <Empty text="No data for this period." />;
  return <div ref={tip.box} className="relative space-y-2.5" onMouseLeave={tip.hide}>
    {shown.map((r, i) => { const n = Number(r.count || 0); return (
      <button key={String(r._id ?? i)} disabled={!onPick} onClick={() => onPick?.(String(r._id))} onMouseMove={(e) => tip.show(e, label(r._id), `${n.toLocaleString()} · ${total ? ((100 * n) / total).toFixed(1) : 0}%`)}
        className={`group grid w-full grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 rounded-lg py-1 text-left text-sm ${onPick ? "cursor-pointer" : "cursor-default"}`}>
        <span className="truncate text-slate-300 group-hover:text-white">{label(r._id)}</span>
        <span className="h-2 rounded-full bg-white/[.05]"><span className="block h-full rounded-full transition-all group-hover:brightness-110" style={{ width: `${Math.max(1.5, (100 * n) / max)}%`, background: LIME }} /></span>
        <span className="min-w-[3.5rem] text-right tabular-nums text-slate-300">{n.toLocaleString()}</span>
      </button>); })}
    {tip.node}
    <p className="pt-1 text-[11px] text-slate-500">{what}{rows.length > 24 ? " · top 24" : ""}{onPick ? " · click a row to filter the detail list" : ""}</p>
  </div>;
}

/* ── Trend: area + line with axis ticks and a hover crosshair ────────────── */
export function Trend({ rows }: { rows: any[] }) {
  const W = 720, H = 240, L = 44, R = 12, T = 14, B = 28;
  const [hover, setHover] = useState<number | null>(null);
  const values = rows.map((r) => Number(r.count || 0));
  const niceMax = useMemo(() => { const m = Math.max(1, ...values); const p = 10 ** Math.floor(Math.log10(m)); return Math.ceil(m / p) * p; }, [values.join()]);
  if (!rows.length) return <Empty text="No records in this period." />;
  const x = (i: number) => L + (rows.length <= 1 ? (W - L - R) / 2 : (i / (rows.length - 1)) * (W - L - R));
  const y = (v: number) => T + (1 - v / niceMax) * (H - T - B);
  const line = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const area = `${line} L${x(values.length - 1)},${H - B} L${x(0)},${H - B} Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(t * niceMax));
  const step = Math.max(1, Math.ceil(rows.length / 6));
  const total = values.reduce((a, b) => a + b, 0);
  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setHover(Math.min(rows.length - 1, Math.max(0, Math.round(((px - L) / (W - L - R)) * (rows.length - 1)))));
  };
  return <div>
    <div className="mb-2 flex items-baseline gap-3"><span className="text-2xl font-semibold tabular-nums">{total.toLocaleString()}</span><span className="text-xs text-slate-500">total · peak {Math.max(...values).toLocaleString()} · avg {(total / rows.length).toFixed(1)}/day</span></div>
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Daily trend" onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        <defs><linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={LIME} stopOpacity=".28" /><stop offset="100%" stopColor={LIME} stopOpacity="0" /></linearGradient></defs>
        {ticks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,.06)" /><text x={L - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#64748b">{t.toLocaleString()}</text></g>)}
        {rows.map((r, i) => i % step === 0 || i === rows.length - 1 ? <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#64748b">{String(r._id).slice(5)}</text> : null)}
        <path d={area} fill="url(#trendFill)" />
        <path d={line} fill="none" stroke={LIME} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {hover != null ? <g><line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="rgba(255,255,255,.25)" strokeDasharray="3 3" /><circle cx={x(hover)} cy={y(values[hover])} r="5" fill={LIME} stroke="#0d1824" strokeWidth="2" /></g> : null}
      </svg>
      {hover != null ? <div className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-lg border border-white/10 bg-ink/95 px-3 py-2 text-xs shadow-xl" style={{ left: `${(x(hover) / W) * 100}%` }}><p className="text-slate-400">{String(rows[hover]._id)}</p><p className="font-semibold tabular-nums">{values[hover].toLocaleString()}</p></div> : null}
    </div>
    <details className="mt-2"><summary className="cursor-pointer text-xs text-slate-500 hover:text-slate-300">Show daily values</summary><div className="mt-2"><DataTable rows={rows.map((r) => ({ day: r._id, count: r.count }))} /></div></details>
  </div>;
}

/* ── Donut: category share with 2px gaps, legend with counts ─────────────── */
export function Donut({ rows }: { rows: any[] }) {
  const tip = useTip();
  const sorted = [...rows].sort((a, b) => Number(b.count || 0) - Number(a.count || 0));
  const parts = sorted.length > 8 ? [...sorted.slice(0, 7), { _id: "Other", count: sorted.slice(7).reduce((s, r) => s + Number(r.count || 0), 0) }] : sorted;
  const total = parts.reduce((s, r) => s + Number(r.count || 0), 0);
  if (!total) return <Empty text="No data for this period." />;
  const C = 2 * Math.PI * 62, gap = parts.length > 1 ? 2 : 0;
  let offset = 0;
  const color = (i: number, r: any) => (r._id === "Other" && i === 7 ? OTHER : SERIES[i]);
  return <div ref={tip.box} className="relative flex flex-wrap items-center gap-8" onMouseLeave={tip.hide}>
    <svg viewBox="0 0 160 160" width="168" height="168" role="img" aria-label="Category share">
      {parts.map((r, i) => {
        const n = Number(r.count || 0), len = (n / total) * C, start = offset; offset += len;
        return <circle key={i} cx="80" cy="80" r="62" fill="none" stroke={color(i, r)} strokeWidth="18" strokeDasharray={`${Math.max(0, len - gap)} ${C - Math.max(0, len - gap)}`} strokeDashoffset={-start} transform="rotate(-90 80 80)"
          onMouseMove={(e) => tip.show(e, label(r._id), `${n.toLocaleString()} · ${((100 * n) / total).toFixed(1)}%`)} className="cursor-default transition-opacity hover:opacity-80" />;
      })}
      <text x="80" y="78" fill="white" textAnchor="middle" fontSize="22" fontWeight="600">{total.toLocaleString()}</text>
      <text x="80" y="97" fill="#64748b" textAnchor="middle" fontSize="11">total</text>
    </svg>
    <ul className="min-w-[12rem] flex-1 space-y-2">
      {parts.map((r, i) => <li key={i} className="flex items-center gap-2.5 text-sm">
        <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: color(i, r) }} />
        <span className="truncate text-slate-300">{label(r._id)}</span>
        <span className="ml-auto tabular-nums text-slate-400">{Number(r.count || 0).toLocaleString()}</span>
        <span className="w-12 text-right tabular-nums text-slate-500">{((100 * Number(r.count || 0)) / total).toFixed(1)}%</span>
      </li>)}
    </ul>
    {tip.node}
  </div>;
}

/* ── Table: sortable, numbers right-aligned, dates readable ──────────────── */
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const cell = (v: unknown) => {
  if (v == null || v === "") return "—";
  if (typeof v === "number") return v.toLocaleString();
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "string" && ISO.test(v)) return new Date(v).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  return typeof v === "object" ? JSON.stringify(v) : String(v);
};
export function DataTable({ rows, onRow }: { rows: Record<string, unknown>[]; onRow?: (r: Record<string, unknown>) => void }) {
  const [sort, setSort] = useState(""), [asc, setAsc] = useState(true);
  const columns = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const numeric = new Set(columns.filter((c) => rows.every((r) => r[c] == null || typeof r[c] === "number")));
  const sorted = sort ? [...rows].sort((a, b) => { const x = a[sort], y = b[sort]; return (asc ? 1 : -1) * (typeof x === "number" && typeof y === "number" ? x - y : cell(x).localeCompare(cell(y))); }) : rows;
  if (!rows.length) return <Empty text="No records match this selection." />;
  return <div className="overflow-hidden rounded-xl border border-white/[.06]">
    <div className="max-h-[560px] overflow-auto">
      <table className="w-full text-left text-sm">
        <thead className="sticky top-0 z-[1] bg-[#0f1d2b]"><tr>
          {columns.map((key) => <th key={key} className={`whitespace-nowrap px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 ${numeric.has(key) ? "text-right" : ""}`}>
            <button onClick={() => { setAsc(sort === key ? !asc : true); setSort(key); }} className="inline-flex items-center gap-1 hover:text-slate-200">{humanize(key)}{sort === key ? (asc ? <ChevronUp size={12} /> : <ChevronDown size={12} />) : null}</button>
          </th>)}
          {onRow ? <th className="px-3 py-2.5" /> : null}
        </tr></thead>
        <tbody>
          {sorted.map((row, index) => <tr key={String(row._id || index)} className="border-t border-white/[.04] odd:bg-white/[.015] hover:bg-white/[.04]">
            {columns.map((key) => { const text = cell(row[key]); return <td key={key} title={text.length > 120 ? text : undefined} className={`max-w-[340px] truncate px-3 py-2.5 align-top ${numeric.has(key) ? "text-right tabular-nums" : "text-slate-300"}`}>{text}</td>; })}
            {onRow ? <td className="px-3 py-2 text-right"><button className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-slate-300 hover:border-lime/50 hover:text-lime" onClick={() => onRow(row)}>Investigate</button></td> : null}
          </tr>)}
        </tbody>
      </table>
    </div>
  </div>;
}

export function Empty({ text }: { text: string }) {
  return <div className="grid place-items-center rounded-xl border border-dashed border-white/10 py-10 text-sm text-slate-500">{text}</div>;
}
export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-2xl bg-white/[.04] ${className}`} />;
}

/* ── Verification funnel ─────────────────────────────────────────────────── */
export function WorkflowDiagram() {
  const steps = ["Register", "Phone verified", "KYC approved", "Active"];
  return <div className="mb-5 flex flex-wrap items-center gap-2 text-xs">
    {steps.map((s, i) => <span key={s} className="flex items-center gap-2"><span className={`rounded-lg border px-3 py-1.5 ${i === steps.length - 1 ? "border-lime/40 bg-lime/10 text-lime" : "border-white/10 bg-white/[.03] text-slate-300"}`}><b className="mr-1.5 text-slate-500">{i + 1}</b>{s}</span>{i < steps.length - 1 ? <span className="text-slate-600">→</span> : null}</span>)}
    <span className="ml-2 text-slate-500">Drivers also pay the registration fee; passengers pay nothing.</span>
  </div>;
}

export { fmt };
