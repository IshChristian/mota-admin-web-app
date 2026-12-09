import { FormEvent, useEffect, useState } from 'react';
import axios from 'axios';
import { Smartphone } from 'lucide-react';
import { adminApi } from '../api';
import { buttonClass, inputClass } from './RemoteTable';

type Config = { key: string; value: unknown };
type Release = { version: string; minVersion: string; message: string; playStoreUrl: string; appStoreUrl: string };

const PLAY_STORE = 'https://play.google.com/store/apps/details?id=com.tiangroupinnovation.mota';
const EMPTY: Release = { version: '', minVersion: '', message: '', playStoreUrl: PLAY_STORE, appStoreUrl: '' };

/**
 * Tells the mobile app which version is newest. Phones on an older version see "Update MOTA"
 * with a button to the Play Store or App Store; below the minimum version they must update.
 */
export function AppVersionCard({ rows, onSaved }: { rows: Config[]; onSaved: () => Promise<void> | void }) {
  const stored = rows.find((r) => r.key === 'mobile_release')?.value as Partial<Release> & Record<string, unknown> | undefined;
  const [form, setForm] = useState<Release>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { setForm({ ...EMPTY, ...Object.fromEntries(Object.entries(stored || {}).filter(([, v]) => typeof v === 'string')) }); }, [JSON.stringify(stored)]);

  const set = (key: keyof Release, value: string) => setForm((f) => ({ ...f, [key]: value.trimStart() }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true); setNote(null);
    try {
      const value = { ...(stored || {}), ...Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])) };
      await adminApi.updateConfig('mobile_release', value, 'Mobile app: latest and minimum version, update message and store links');
      setNote({ ok: true, text: form.version ? `Saved. Phones older than ${form.version} will be asked to update${form.minVersion ? `; below ${form.minVersion} they must.` : '.'}` : 'Saved.' });
      await onSaved();
    } catch (err) {
      setNote({ ok: false, text: axios.isAxiosError(err) ? String(err.response?.data?.message || err.message) : 'Could not save.' });
    } finally { setSaving(false); }
  };

  return <form onSubmit={submit} className="mb-6 rounded-2xl border border-white/10 bg-panel p-5">
    <div className="mb-4 flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-lime/10 text-lime"><Smartphone size={18} /></span><div><h3 className="font-semibold">App version</h3><p className="text-xs text-slate-400">When you publish a new app version, enter it here. Phones on an older version see “Update MOTA” and go straight to the store.</p></div></div>
    <div className="grid gap-3 md:grid-cols-2">
      <label className="grid gap-1 text-sm"><span className="text-slate-400">Latest version (asks to update)</span><input className={inputClass} placeholder="1.1.0" value={form.version} onChange={(e) => set('version', e.target.value)} /></label>
      <label className="grid gap-1 text-sm"><span className="text-slate-400">Minimum version (must update, optional)</span><input className={inputClass} placeholder="1.0.0" value={form.minVersion} onChange={(e) => set('minVersion', e.target.value)} /></label>
      <label className="grid gap-1 text-sm md:col-span-2"><span className="text-slate-400">Message shown in the app (optional)</span><input className={inputClass} maxLength={300} placeholder="Faster booking and clearer prices." value={form.message} onChange={(e) => set('message', e.target.value)} /></label>
      <label className="grid gap-1 text-sm"><span className="text-slate-400">Google Play link</span><input className={inputClass} value={form.playStoreUrl} onChange={(e) => set('playStoreUrl', e.target.value)} /></label>
      <label className="grid gap-1 text-sm"><span className="text-slate-400">App Store link (iPhone)</span><input className={inputClass} placeholder="https://apps.apple.com/…" value={form.appStoreUrl} onChange={(e) => set('appStoreUrl', e.target.value)} /></label>
    </div>
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <button className={buttonClass} disabled={saving}>{saving ? 'Saving…' : 'Save app version'}</button>
      {note ? <span role="status" className={`text-sm ${note.ok ? 'text-emerald-300' : 'text-red-300'}`}>{note.text}</span> : null}
    </div>
  </form>;
}
