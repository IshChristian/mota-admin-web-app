import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Clock, Download, Gift, Heart, Mail, PenLine, Search, Send, ShieldCheck, Smile, Sparkles, Star, Sun, UserRound, Users, Wrench, X, RefreshCw } from 'lucide-react';
import { emailApi, type EmailDraft, type EmailTemplate, type RecipientFilter } from '../api';
import { ErrorBanner, PageHeader, buttonClass, inputClass, secondaryButtonClass } from '../components/RemoteTable';

type Recipient = { _id: string; firstName?: string; lastName?: string; email: string; phone?: string; role: string; isActive?: boolean; kycLevel?: string };
type EmailStatus = { ok: boolean; route: string | null; gmailHttps: boolean; advice: string; routes: { route: string; ok: boolean; error?: string }[] };
type Campaign = { _id: string; subject: string; templateId: string; audience: string; total: number; sent: number; failed: number; status: string; createdAt: string; sentBy?: { firstName?: string; lastName?: string } };

const ICONS: Record<string, typeof Star> = { star: Star, clock: Clock, download: Download, smile: Smile, shield: ShieldCheck, sparkles: Sparkles, gift: Gift, tool: Wrench, heart: Heart, user: UserRound, sun: Sun, edit: PenLine };
const ROLE_LABEL: Record<string, string> = { client: 'Passenger', driver: 'Driver', agent: 'Agent' };
const ROUTE_LABEL = (route: string) => (route === 'gmail https' ? 'Gmail over HTTPS' : route.startsWith('brevo') ? 'Brevo' : route.replace(/^smtp /, 'SMTP '));

/** Whether the server can send email right now, and what to do if it can't. */
function EmailConnection() {
  const [status, setStatus] = useState<EmailStatus | null>(null);
  const [checking, setChecking] = useState(false);
  const [failed, setFailed] = useState('');
  const check = useCallback(async () => {
    setChecking(true); setFailed('');
    try {
      const data = (await emailApi.status()).data.data;
      // Older servers answer with only the list of routes.
      setStatus(Array.isArray(data) ? { ok: data.some((r: { ok: boolean }) => r.ok), route: data.find((r: { ok: boolean }) => r.ok)?.route || null, gmailHttps: data.some((r: { route: string }) => r.route === 'gmail https'), advice: '', routes: data } : data);
    } catch (err) { setFailed(message(err, 'Could not check the email connection.')); }
    finally { setChecking(false); }
  }, []);
  useEffect(() => { void check(); }, [check]);

  const good = status?.ok;
  return <div className={`mb-6 rounded-2xl border p-4 ${!status && !failed ? 'border-white/10 bg-panel' : good ? 'border-lime/40 bg-lime/5' : 'border-red-400/40 bg-red-500/5'}`}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2 text-sm">
        {status && good ? <CheckCircle2 size={18} className="text-lime" /> : status || failed ? <AlertTriangle size={18} className="text-red-400" /> : <Mail size={18} className="text-slate-400" />}
        <b>Connection</b>
        <span className="text-slate-400">{checking ? 'Checking…' : failed ? failed : !status ? '' : good ? `Email can be sent (${ROUTE_LABEL(status.route || '')}).` : 'This server cannot send email right now.'}</span>
      </div>
      <button className={secondaryButtonClass} onClick={() => void check()} disabled={checking}><RefreshCw size={14} className={checking ? 'animate-spin' : ''} /> Check again</button>
    </div>
    {status && !good ? <div className="mt-3 grid gap-3 text-sm">
      {status.advice ? <p className="text-slate-200">{status.advice}</p> : null}
      <ul className="grid gap-1 text-xs text-slate-400">
        {status.routes.map((r) => <li key={r.route}>{r.ok ? '✓' : '✗'} {ROUTE_LABEL(r.route)}{r.error ? ` — ${r.error}` : ''}</li>)}
      </ul>
      {!status.gmailHttps ? <ol className="list-decimal space-y-1 pl-5 text-xs text-slate-400">
        <li>In Google Cloud Console, signed in as the Gmail that sends: create a project and enable the Gmail API.</li>
        <li>OAuth consent screen: External, add that Gmail as a test user, then press "Publish app".</li>
        <li>Credentials → Create OAuth client ID → Desktop app. Copy the ID and secret.</li>
        <li>On a laptop, in the backend folder: <code className="text-lime">GMAIL_CLIENT_ID=… GMAIL_CLIENT_SECRET=… node scripts/gmailAuth.js</code>, open the link and allow "Send email".</li>
        <li>Put GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN and GMAIL_SENDER on Render → Environment, then restart. Press "Check again".</li>
      </ol> : null}
    </div> : null}
  </div>;
}

const message = (err: unknown, fallback: string) => (axios.isAxiosError(err) ? String(err.response?.data?.message || fallback) : fallback);
const name = (r: { firstName?: string; lastName?: string }) => [r.firstName, r.lastName].filter(Boolean).join(' ') || '—';
const selectClass = 'rounded-xl border border-white/10 bg-panel px-3 py-2.5 text-sm outline-none focus:border-lime';

export function EmailDeliveryPage() {
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [draft, setDraft] = useState<EmailDraft | null>(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');

  // Recipients
  const [mode, setMode] = useState<'selected' | 'filter'>('selected');
  const [filter, setFilter] = useState<RecipientFilter>({ search: '', role: '', status: '', kyc: '' });
  const [rows, setRows] = useState<Recipient[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loadingRows, setLoadingRows] = useState(false);
  const [chosen, setChosen] = useState<Map<string, Recipient>>(new Map());

  // Sending
  const [testEmail, setTestEmail] = useState('');
  const [busy, setBusy] = useState<'' | 'test' | 'send'>('');
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);

  const loadTemplates = useCallback(async () => {
    setError('');
    try {
      const res = await emailApi.templates();
      setTemplates(res.data.data);
      setDraft((d) => d || pick(res.data.data[0]));
    } catch (err) { setError(message(err, 'Could not load the email templates.')); }
  }, []);
  const loadCampaigns = useCallback(async () => { try { setCampaigns((await emailApi.campaigns()).data.data); } catch { /* history is optional */ } }, []);
  useEffect(() => { void loadTemplates(); void loadCampaigns(); }, [loadTemplates, loadCampaigns]);

  // Follow big sends that continue in the background.
  useEffect(() => {
    if (!campaigns.some((c) => c.status === 'sending')) return;
    const id = window.setInterval(() => void loadCampaigns(), 5000);
    return () => window.clearInterval(id);
  }, [campaigns, loadCampaigns]);

  const generation = useRef(0);
  useEffect(() => {
    const run = ++generation.current;
    setLoadingRows(true);
    const t = window.setTimeout(async () => {
      try {
        const res = await emailApi.recipients({ ...filter, page, limit: 20 });
        if (run !== generation.current) return;
        setRows(res.data.data); setTotal(res.data.total); setPages(res.data.pages);
      } catch (err) { if (run === generation.current) setError(message(err, 'Could not load users.')); }
      finally { if (run === generation.current) setLoadingRows(false); }
    }, 300);
    return () => window.clearTimeout(t);
  }, [filter, page]);

  // Live preview of the email as people will see it.
  useEffect(() => {
    if (!draft) return;
    const t = window.setTimeout(async () => {
      try { setPreview((await emailApi.preview(draft)).data.data.html); } catch { /* the form shows what's missing on send */ }
    }, 400);
    return () => window.clearTimeout(t);
  }, [draft]);

  const pick = (t: EmailTemplate): EmailDraft => ({ templateId: t.id, subject: t.subject, heading: t.heading, body: t.body, ctaLabel: t.ctaLabel, ctaUrl: t.ctaUrl });
  const setField = (key: keyof EmailDraft, value: string) => setDraft((d) => (d ? { ...d, [key]: value } : d));
  const setFilterField = (key: keyof RecipientFilter, value: string) => { setPage(1); setFilter((f) => ({ ...f, [key]: value })); };

  const toggle = (r: Recipient) => setChosen((m) => { const next = new Map(m); if (next.has(r._id)) next.delete(r._id); else next.set(r._id, r); return next; });
  const allOnPage = rows.length > 0 && rows.every((r) => chosen.has(r._id));
  const togglePage = () => setChosen((m) => { const next = new Map(m); rows.forEach((r) => (allOnPage ? next.delete(r._id) : next.set(r._id, r))); return next; });
  const audienceCount = mode === 'selected' ? chosen.size : total;
  const current = useMemo(() => templates.find((t) => t.id === draft?.templateId), [templates, draft?.templateId]);

  const send = async (kind: 'test' | 'send') => {
    if (!draft) return;
    setBusy(kind); setResult(null); setConfirming(false);
    try {
      const body = kind === 'test' ? { ...draft, testEmail: testEmail.trim() } : mode === 'selected' ? { ...draft, userIds: [...chosen.keys()] } : { ...draft, filter };
      const res = await emailApi.send(body);
      setResult({ ok: true, text: res.data.message });
      if (kind === 'send' && mode === 'selected') setChosen(new Map());
      void loadCampaigns();
    } catch (err) { setResult({ ok: false, text: message(err, 'The email could not be sent.') }); }
    finally { setBusy(''); }
  };

  return <section>
    <PageHeader title="Email delivery" description="Pick a ready-made email, adjust the words, choose one person or many, and send. {{firstName}} becomes each person's name." />
    {error ? <ErrorBanner message={error} retry={() => { void loadTemplates(); setFilter((f) => ({ ...f })); }} /> : null}
    <EmailConnection />

    {/* 1. Templates */}
    <div className="mb-6">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">1 · Choose a template</h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
        {templates.map((t) => { const Icon = ICONS[t.icon] || Mail; const active = draft?.templateId === t.id; return (
          <button key={t.id} onClick={() => setDraft(pick(t))} className={`group rounded-2xl border p-4 text-left transition ${active ? 'border-lime bg-lime/10 shadow-glow' : 'border-white/10 bg-panel hover:border-white/25'}`}>
            <span className={`mb-3 grid h-9 w-9 place-items-center rounded-xl ${active ? 'bg-lime text-ink' : 'bg-white/5 text-slate-300'}`}><Icon size={18} /></span>
            <b className="block text-sm">{t.name}</b>
            <small className="text-xs text-slate-500">{t.audience}</small>
          </button>); })}
      </div>
    </div>

    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {/* 2. Message */}
      <div className="rounded-2xl border border-white/10 bg-panel p-5">
        <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-500">2 · Write the message {current ? <span className="normal-case text-slate-400">· {current.name}</span> : null}</h3>
        {draft ? <div className="grid gap-3">
          <label className="grid gap-1 text-sm"><span className="text-slate-400">Subject</span><input className={inputClass} value={draft.subject} onChange={(e) => setField('subject', e.target.value)} maxLength={200} /></label>
          <label className="grid gap-1 text-sm"><span className="text-slate-400">Title in the email</span><input className={inputClass} value={draft.heading} onChange={(e) => setField('heading', e.target.value)} maxLength={200} /></label>
          <label className="grid gap-1 text-sm"><span className="text-slate-400">Message</span><textarea className={`${inputClass} min-h-48 font-[inherit] leading-relaxed`} value={draft.body} onChange={(e) => setField('body', e.target.value)} maxLength={8000} /></label>
          <div className="grid gap-3 sm:grid-cols-[1fr_1.6fr]">
            <label className="grid gap-1 text-sm"><span className="text-slate-400">Button text (optional)</span><input className={inputClass} value={draft.ctaLabel} onChange={(e) => setField('ctaLabel', e.target.value)} maxLength={60} /></label>
            <label className="grid gap-1 text-sm"><span className="text-slate-400">Button link</span><input className={inputClass} value={draft.ctaUrl} onChange={(e) => setField('ctaUrl', e.target.value)} placeholder="https://… or {{storeUrl}}" /></label>
          </div>
          <p className="text-xs text-slate-500">Use <code className="text-lime">{'{{firstName}}'}</code> for the person's name and <code className="text-lime">{'{{storeUrl}}'}</code> for the Play Store link set in Settings → App version.</p>
        </div> : <p className="text-sm text-slate-500">Loading templates…</p>}
      </div>

      {/* Preview */}
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-panel">
        <div className="flex items-center gap-2 border-b border-white/10 px-5 py-3 text-xs text-slate-400"><Mail size={14} /> Preview <span className="ml-auto truncate">{draft?.subject.replace(/\{\{\s*firstName\s*\}\}/g, 'Aline')}</span></div>
        {preview ? <iframe title="Email preview" sandbox="" srcDoc={preview} className="h-[560px] w-full bg-[#eef2f6]" /> : <div className="grid h-[560px] place-items-center text-sm text-slate-500">Preview appears here</div>}
      </div>
    </div>

    {/* 3. Recipients */}
    <div className="mt-6 rounded-2xl border border-white/10 bg-panel p-5">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">3 · Choose who gets it</h3>
        <div className="ml-auto flex rounded-xl border border-white/10 p-1 text-sm">
          <button onClick={() => setMode('selected')} className={`rounded-lg px-3 py-1.5 ${mode === 'selected' ? 'bg-lime font-semibold text-ink' : 'text-slate-400'}`}>People I tick</button>
          <button onClick={() => setMode('filter')} className={`rounded-lg px-3 py-1.5 ${mode === 'filter' ? 'bg-lime font-semibold text-ink' : 'text-slate-400'}`}>Everyone matching the filter</button>
        </div>
      </div>
      <div className="mb-4 grid gap-3 md:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
        <label className="relative"><Search size={16} className="absolute left-3 top-3 text-slate-500" /><input className={`${inputClass} pl-9`} placeholder="Search by email, name or phone" value={filter.search} onChange={(e) => setFilterField('search', e.target.value)} /></label>
        <select className={selectClass} value={filter.role} onChange={(e) => setFilterField('role', e.target.value)}><option value="">All users</option><option value="client">Passengers</option><option value="driver">Drivers</option><option value="agent">Agents</option></select>
        <select className={selectClass} value={filter.status} onChange={(e) => setFilterField('status', e.target.value)}><option value="">Any account status</option><option value="active">Active</option><option value="inactive">Not active</option></select>
        <select className={selectClass} value={filter.kyc} onChange={(e) => setFilterField('kyc', e.target.value)}><option value="">Any verification</option><option value="full">Fully verified</option><option value="basic">Not fully verified</option></select>
      </div>

      {mode === 'selected' && chosen.size ? <div className="mb-3 flex flex-wrap gap-2">
        {[...chosen.values()].slice(0, 12).map((r) => <span key={r._id} className="inline-flex items-center gap-1 rounded-full bg-lime/10 px-3 py-1 text-xs text-lime">{r.email}<button aria-label={`Remove ${r.email}`} onClick={() => toggle(r)}><X size={12} /></button></span>)}
        {chosen.size > 12 ? <span className="rounded-full bg-white/5 px-3 py-1 text-xs text-slate-400">+{chosen.size - 12} more</span> : null}
        <button onClick={() => setChosen(new Map())} className="text-xs text-slate-400 underline">Clear</button>
      </div> : null}

      <div className="overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full text-left text-sm">
          <thead className="bg-white/5 text-xs uppercase tracking-wider text-slate-500"><tr>
            {mode === 'selected' ? <th className="w-10 px-3 py-3"><input type="checkbox" aria-label="Choose everyone on this page" checked={allOnPage} onChange={togglePage} className="accent-lime" /></th> : null}
            <th className="px-3 py-3">Name</th><th className="px-3 py-3">Email</th><th className="px-3 py-3">Role</th><th className="px-3 py-3">Status</th>
          </tr></thead>
          <tbody className={loadingRows ? 'opacity-50' : ''}>
            {rows.map((r) => <tr key={r._id} onClick={mode === 'selected' ? () => toggle(r) : undefined} className={`border-t border-white/5 ${mode === 'selected' ? 'cursor-pointer hover:bg-white/5' : ''} ${chosen.has(r._id) && mode === 'selected' ? 'bg-lime/5' : ''}`}>
              {mode === 'selected' ? <td className="px-3 py-2.5"><input type="checkbox" aria-label={`Choose ${r.email}`} checked={chosen.has(r._id)} onChange={() => toggle(r)} onClick={(e) => e.stopPropagation()} className="accent-lime" /></td> : null}
              <td className="px-3 py-2.5">{name(r)}</td>
              <td className="px-3 py-2.5 text-slate-300">{r.email}</td>
              <td className="px-3 py-2.5">{ROLE_LABEL[r.role] || r.role}</td>
              <td className="px-3 py-2.5"><span className={`rounded-full px-2 py-0.5 text-xs ${r.isActive ? 'bg-emerald-400/10 text-emerald-300' : 'bg-white/5 text-slate-400'}`}>{r.isActive ? 'Active' : 'Not active'}</span>{r.kycLevel === 'full' ? <span className="ml-1 rounded-full bg-sky-400/10 px-2 py-0.5 text-xs text-sky-300">Verified</span> : null}</td>
            </tr>)}
            {!rows.length && !loadingRows ? <tr><td colSpan={5} className="px-3 py-10 text-center text-slate-500">No users with an email match this search.</td></tr> : null}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center gap-3 text-sm text-slate-400">
        <span>{total.toLocaleString()} {total === 1 ? 'person' : 'people'} with an email</span>
        <span className="ml-auto">Page {page} of {pages}</span>
        <button aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)} className={secondaryButtonClass}><ChevronLeft size={16} /></button>
        <button aria-label="Next page" disabled={page >= pages} onClick={() => setPage(page + 1)} className={secondaryButtonClass}><ChevronRight size={16} /></button>
      </div>
    </div>

    {/* 4. Send */}
    <div className="sticky bottom-0 z-10 mt-6 rounded-2xl border border-white/10 bg-ink/95 p-4 backdrop-blur">
      {result ? <p role="status" className={`mb-3 flex items-center gap-2 text-sm ${result.ok ? 'text-emerald-300' : 'text-red-300'}`}>{result.ok ? <CheckCircle2 size={16} /> : <X size={16} />}{result.text}</p> : null}
      <div className="flex flex-wrap items-center gap-3">
        <input className={`${inputClass} max-w-xs`} type="email" placeholder="Send a test to (your email)" value={testEmail} onChange={(e) => setTestEmail(e.target.value)} />
        <button className={secondaryButtonClass} disabled={!draft || !testEmail.trim() || !!busy} onClick={() => void send('test')}>{busy === 'test' ? 'Sending…' : 'Send test'}</button>
        <span className="ml-auto flex items-center gap-2 text-sm text-slate-400"><Users size={16} />{audienceCount.toLocaleString()} {mode === 'selected' ? 'chosen' : 'matching'}</span>
        {confirming
          ? <span className="flex items-center gap-2 text-sm">Send to {audienceCount.toLocaleString()} {audienceCount === 1 ? 'person' : 'people'}?<button className={buttonClass} onClick={() => void send('send')}>Yes, send</button><button className={secondaryButtonClass} onClick={() => setConfirming(false)}>Cancel</button></span>
          : <button className={`${buttonClass} flex items-center gap-2`} disabled={!draft || !audienceCount || !!busy} onClick={() => setConfirming(true)}><Send size={16} />{busy === 'send' ? 'Sending…' : 'Send email'}</button>}
      </div>
    </div>

    {/* Recent sends */}
    <div className="mt-6 rounded-2xl border border-white/10 bg-panel p-5">
      <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-500">Recent sends</h3>
      {campaigns.length ? <div className="grid gap-2">
        {campaigns.map((c) => { const done = c.sent + c.failed; const pct = c.total ? Math.round((done / c.total) * 100) : 0; return (
          <div key={c._id} className="grid items-center gap-3 rounded-xl border border-white/5 bg-white/[.02] px-4 py-3 text-sm md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]">
            <div className="min-w-0"><b className="block truncate">{c.subject}</b><small className="text-slate-500">{new Date(c.createdAt).toLocaleString()} · {c.audience === 'test' ? 'Test' : c.audience === 'filter' ? 'Filter' : 'Chosen people'}{c.sentBy ? ` · by ${name(c.sentBy)}` : ''}</small></div>
            <div><div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className={`h-full ${c.failed && !c.sent ? 'bg-red-400' : 'bg-lime'}`} style={{ width: `${pct}%` }} /></div><small className="text-slate-500">{c.sent} sent{c.failed ? ` · ${c.failed} failed` : ''} of {c.total}</small></div>
            <span className={`justify-self-start rounded-full px-2.5 py-1 text-xs md:justify-self-end ${c.status === 'done' ? 'bg-emerald-400/10 text-emerald-300' : c.status === 'failed' ? 'bg-red-400/10 text-red-300' : 'bg-amber-400/10 text-amber-300'}`}>{c.status === 'done' ? 'Delivered' : c.status === 'failed' ? 'Failed' : 'Sending…'}</span>
          </div>); })}
      </div> : <p className="text-sm text-slate-500">Nothing sent yet.</p>}
    </div>
  </section>;
}
