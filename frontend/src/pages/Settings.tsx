import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, DatabaseBackup, Download, Gauge, Globe, MessagesSquare, Trash2, UserX, KeyRound, LogOut, Mail, Phone, Plus, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { BRAND } from '../brand';
import { NdaLetter, type SignedNda } from './NdaLetter';
import { download } from '../api';
import { api, setToken } from '../api';
import { useAuth, useData, useToast, Modal, Loading, bytes, ROLE_LABEL, type Role, type Perm } from '../lib';

interface U { id: number; email: string; notify_email: string | null; email_notifications?: boolean; name: string; title?: string | null; can_message_team?: boolean; role: Role; permissions?: Perm[]; active: boolean; last_login_at: string | null; must_change_password?: boolean; locked_until?: string | null; failed_logins?: number }
interface Audit { id: number; action: string; entity: string | null; entity_id: string | null; ip: string | null; created_at: string; user_name: string | null }
interface Status { storageEnabled: boolean; timezone: string; backupSchedule: string; lastBackup: { created_at: string; size: number } | null }

const when = (d: string | null) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Never');

export default function Settings() {
  const { user, can, has, logout } = useAuth();
  const toast = useToast();
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });

  async function changePw(e: FormEvent) {
    e.preventDefault();
    if (pw.newPassword !== pw.confirm) return toast('The new passwords do not match.', true);
    try {
      const r = await api.post<{ token: string }>('/auth/change-password', pw);
      setToken(r.token);
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
      toast('Password changed. Other devices have been signed out.');
    } catch (err) { toast((err as Error).message, true); }
  }
  async function logoutAll() {
    if (!window.confirm('Sign out on every device, including this one?')) return;
    await api.post('/auth/logout-all').catch(() => {});
    logout();
  }

  return (
    <>
      <div className="page-head"><div><h1>Settings</h1><p>Signed in as {user?.name}{user?.title ? `, ${user.title}` : ''} ({user?.email}).</p></div></div>
      <div className="panel org-strip" style={{ marginBottom: 16 }}>
        <img src={BRAND.logo} alt="RTL" />
        <div style={{ flex: 1, minWidth: 220 }}>
          <h2>Growth Desk for RTL</h2>
          <p className="muted" style={{ fontSize: 13.5 }}>{BRAND.legal} · {BRAND.ceo}, {BRAND.ceoTitle}</p>
        </div>
        <div className="org-links">
          <a href={`mailto:${BRAND.email}`}><Mail /> {BRAND.email}</a>
          <a href={BRAND.whatsapp} target="_blank" rel="noreferrer noopener"><Phone /> {BRAND.phone}</a>
          <a href={BRAND.website} target="_blank" rel="noreferrer noopener"><Globe /> {BRAND.websiteLabel}</a>
        </div>
      </div>
      {!can('admin') && <MyNda />}
      <div className="stack" style={{ marginBottom: 16 }}>
        {can('admin') && (
        <form className="panel panel-pad stack" style={{ gap: 12 }} onSubmit={changePw}>
            <h2><KeyRound size={18} style={{ verticalAlign: -3 }} /> Change password</h2>
            <div className="field"><label htmlFor="cp">Current password</label><input id="cp" type="password" className="input" required autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></div>
            <div className="field"><label htmlFor="np">New password</label><input id="np" type="password" className="input" required minLength={10} autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /><span className="hint">At least 10 characters, with letters and numbers.</span></div>
            <div className="field"><label htmlFor="np2">Repeat new password</label><input id="np2" type="password" className="input" required autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></div>
            <div><button className="btn btn-primary">Change password</button></div>
          </form>
        )}
        <div className="panel panel-pad stack" style={{ gap: 12 }}>
          <h2><ShieldCheck size={18} style={{ verticalAlign: -3 }} /> Security</h2>
          <p className="muted">{can('admin') ? 'All data lives in your private database and storage, never in the code repository. Login emails, private notes and backups are encrypted with AES-256. Accounts lock for 15 minutes after 5 wrong passwords.' : 'Signed in on a shared or lost device? Sign out everywhere.'}</p>
          <div><button className="btn" onClick={logoutAll}><LogOut /> Sign out on all devices</button></div>
          {can('admin') && <BackupBox />}
          {can('admin') && <Integrations />}
        </div>
      </div>
      <EmailPrefs />
      {can('admin') && <EmailAndAi />}
      {has('team.manage') && <UsersPanel />}
      {can('admin') && <NdaRecords />}
      {can('admin') && <AuditPanel />}
    </>
  );
}

function EmailPrefs() {
  const toast = useToast();
  const { can } = useAuth();
  const { data, setData } = useData<{ user: { email: string; notify_email: string | null; email_notifications: boolean } }>('/auth/me');
  const [addr, setAddr] = useState<string | null>(null);
  if (!data) return null;
  const u = data.user;
  const on = u.email_notifications !== false;
  const current = u.notify_email || u.email;
  async function save(body: { email_notifications?: boolean; notify_email?: string }, msg: string) {
    try {
      await api.patch('/auth/preferences', body);
      setData({ user: { ...u, ...body, notify_email: body.notify_email !== undefined ? body.notify_email || null : u.notify_email } });
      toast(msg);
      setAddr(null);
    } catch (e) { toast((e as Error).message, true); }
  }
  return (
    <div className="panel panel-pad" style={{ marginBottom: 16 }}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 240 }}>
          <h2><Mail size={18} style={{ verticalAlign: -3 }} /> Email notifications</h2>
          <p className="muted" style={{ marginTop: 4 }}>New tasks, changes, comments, completions and deadline reminders are sent to <b>{current}</b>. Announcements, meetings and important messages are always emailed.</p>
          {can('admin') && (addr === null
            ? <button className="btn btn-sm" style={{ marginTop: 8 }} onClick={() => setAddr(u.notify_email || '')}>Change notification email</button>
            : (
              <form className="row" style={{ marginTop: 8 }} onSubmit={(e) => { e.preventDefault(); save({ notify_email: addr.trim() }, addr.trim() ? `Notifications will go to ${addr.trim()}` : 'Notifications will go to your login email'); }}>
                <input className="input" type="email" style={{ maxWidth: 300 }} value={addr} onChange={(e) => setAddr(e.target.value)} placeholder={`Leave empty to use ${u.email}`} aria-label="Notification email" autoFocus />
                <button className="btn btn-primary btn-sm">Save</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAddr(null)}>Cancel</button>
              </form>
            ))}
        </div>
        <label className="check"><input type="checkbox" checked={on} onChange={() => save({ email_notifications: !on }, !on ? 'Email notifications on' : 'Email notifications off — you will still see them in the app')} /> Email me</label>
      </div>
    </div>
  );
}

function EmailAndAi() {
  const toast = useToast();
  const status = useData<{ email: string | null; appUrl: string; ai: boolean; aiModel: string }>('/system/status');
  const log = useData<{ id: number; to_email: string; subject: string; kind: string | null; status: string; error: string | null; created_at: string }[]>('/system/emails');
  const [busy, setBusy] = useState(false);
  if (!status.data) return null;
  const s = status.data;
  async function test() {
    setBusy(true);
    try { const r = await api.post<{ to: string }>('/system/test-email'); toast(`Test email sent to ${r.to}`); } catch (e) { toast((e as Error).message, true); } finally { setBusy(false); log.reload(); }
  }
  return (
    <div className="grid cols-2" style={{ marginBottom: 16 }}>
      <div className="panel panel-pad stack" style={{ gap: 10 }}>
        <h2><Mail size={18} style={{ verticalAlign: -3 }} /> Email delivery</h2>
        {s.email ? <p><span className="badge badge-good">Connected</span> Sending with {s.email === 'resend' ? 'Resend' : s.email === 'smtp' ? 'SMTP' : 'local outbox'}. Links in emails open <b>{s.appUrl || '(set APP_URL)'}</b>.</p>
          : <p><span className="badge badge-warn">Not set up</span> Add <b>RESEND_API_KEY</b> and <b>EMAIL_FROM</b> on Railway to send emails. Until then, notifications appear in the app only.</p>}
        <div><button className="btn btn-sm" onClick={test} disabled={busy || !s.email}>{busy ? 'Sending…' : 'Send a test email to me'}</button></div>
        <div className="table-wrap" style={{ maxHeight: 220, overflowY: 'auto', border: '1px solid var(--line-2)', borderRadius: 10 }}>
          <table className="t" style={{ fontSize: 13 }}>
            <thead><tr><th>Sent</th><th>To</th><th>Subject</th><th>Status</th></tr></thead>
            <tbody>{(log.data || []).map((e) => (
              <tr key={e.id}><td className="muted" style={{ whiteSpace: 'nowrap' }}>{when(e.created_at)}</td><td>{e.to_email}</td><td>{e.subject}</td>
                <td title={e.error || ''}>{e.status === 'sent' ? <span className="badge badge-good">Sent</span> : e.status === 'failed' ? <span className="badge badge-bad">Failed</span> : <span className="badge">Skipped</span>}</td></tr>
            ))}</tbody>
          </table>
          {log.data?.length === 0 && <p className="faint" style={{ padding: 12 }}>No emails yet.</p>}
        </div>
      </div>
      <AiProviders />
    </div>
  );
}

interface AiKey {
  id: number; provider: string; providerLabel: string; pricing: string; label: string; key_hint: string | null; models: string[];
  customModels: boolean; base_url: string | null; position: number; enabled: boolean; state: string; stateText: string;
  message: string | null; last_model: string | null; checked_at: string | null; last_ok_at: string | null;
}
interface Preset { label: string; pricing: string; keyUrl: string; models: string[]; needsBaseUrl: boolean }
interface KeyForm { id?: number; provider: string; label: string; apiKey: string; models: string; base_url: string }

/** Admin manages AI keys: add several accounts, reorder, pause, replace, test. First healthy key in order is used. */
function AiProviders() {
  const toast = useToast();
  const { data, setData, reload } = useData<{ fallback: boolean; presets: Record<string, Preset>; keys: AiKey[] }>('/system/ai');
  const [busy, setBusy] = useState<string | null>(null);
  const [form, setForm] = useState<KeyForm | null>(null);
  if (!data) return null;
  const keys = data.keys;
  const setKeys = (k: AiKey[]) => setData({ ...data, keys: k });
  const replace = (k: AiKey) => setKeys(keys.map((x) => (x.id === k.id ? k : x)));

  async function run<T>(id: string, fn: () => Promise<T>) {
    setBusy(id);
    try { return await fn(); } catch (e) { toast((e as Error).message, true); } finally { setBusy(null); }
  }
  const testAll = () => run('all', async () => {
    const r = await api.post<{ keys: AiKey[] }>('/system/ai/test');
    setKeys(r.keys);
    const ok = r.keys.filter((k) => k.state === 'ok').length;
    toast(ok ? `${ok} key${ok > 1 ? 's' : ''} working` : 'No key is working — see the reasons below', !ok);
  });
  const testOne = (k: AiKey) => run(`t${k.id}`, async () => { const r = await api.post<AiKey>(`/system/ai/keys/${k.id}/test`); replace(r); toast(`${r.label}: ${r.stateText}`, r.state !== 'ok'); });
  const toggle = (k: AiKey) => run(`p${k.id}`, async () => { replace(await api.put<AiKey>(`/system/ai/keys/${k.id}`, { enabled: !k.enabled })); });
  const remove = (k: AiKey) => window.confirm(`Delete the key "${k.label}"?`) && run(`d${k.id}`, async () => { await api.del(`/system/ai/keys/${k.id}`); reload(); toast('Key deleted'); });
  const move = (k: AiKey, dir: -1 | 1) => run(`m${k.id}`, async () => {
    const ids = keys.map((x) => x.id); const i = ids.indexOf(k.id); const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    setKeys((await api.post<{ keys: AiKey[] }>('/system/ai/keys/reorder', { ids })).keys);
  });

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    const models = form.models.split(',').map((m) => m.trim()).filter(Boolean);
    const body = { provider: form.provider, label: form.label.trim(), apiKey: form.apiKey.trim(), models, base_url: form.base_url.trim() };
    await run('save', async () => {
      const k = form.id ? await api.put<AiKey>(`/system/ai/keys/${form.id}`, body) : await api.post<AiKey>('/system/ai/keys', body);
      toast(`${k.label}: ${k.stateText}`, k.state !== 'ok');
      setForm(null);
      reload();
    });
  }
  const tone = (s: string) => (s === 'ok' ? 'badge-good' : s === 'invalid' || s === 'quota' ? 'badge-bad' : s === 'unknown' || s === 'paused' ? '' : 'badge-warn');
  const working = keys.filter((k) => k.state === 'ok').length;
  const preset = form ? data.presets[form.provider] : null;

  return (
    <div className="panel panel-pad stack" style={{ gap: 10 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2><Sparkles size={18} style={{ verticalAlign: -3 }} /> AI providers</h2>
        <div className="row">
          {keys.length > 0 && <button className="btn btn-sm" onClick={testAll} disabled={!!busy}>{busy === 'all' ? 'Testing…' : 'Test all'}</button>}
          <button className="btn btn-sm btn-primary" onClick={() => setForm({ provider: 'gemini', label: '', apiKey: '', models: data.presets.gemini.models.join(', '), base_url: '' })}><Plus size={14} /> Add key</button>
        </div>
      </div>
      <p className="muted" style={{ fontSize: 13.5 }}>
        Keys are tried from top to bottom. The first one that works is used; expired keys and keys out of credit are skipped automatically.
        Add as many accounts as you like — free ones first saves money. Suggestions only appear when you press <b>New task</b>.
      </p>
      {keys.length > 0 && working === 0 && keys.some((k) => k.enabled && k.state !== 'unknown') && (
        <div className="notice"><AlertTriangle /><span>No AI key is working right now. Replace the keys marked red or add a free one (Gemini, Groq, Cerebras or Mistral).</span></div>
      )}
      {keys.length === 0 ? <div className="empty" style={{ padding: 20 }}><h3>No AI keys yet</h3><p>Add a free Gemini or Groq key to get task suggestions.</p></div> : (
        <div className="stack" style={{ gap: 8 }}>
          {keys.map((k, i) => (
            <div key={k.id} className="row" style={{ border: '1px solid var(--line-2)', borderRadius: 10, padding: '10px 12px', flexWrap: 'nowrap', alignItems: 'flex-start', opacity: k.enabled ? 1 : 0.6 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <button className="btn btn-ghost btn-icon btn-sm" style={{ height: 22, width: 26 }} disabled={i === 0 || !!busy} onClick={() => move(k, -1)} aria-label="Move up">▲</button>
                <span className="faint num" style={{ textAlign: 'center', fontSize: 12 }}>{i + 1}</span>
                <button className="btn btn-ghost btn-icon btn-sm" style={{ height: 22, width: 26 }} disabled={i === keys.length - 1 || !!busy} onClick={() => move(k, 1)} aria-label="Move down">▼</button>
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="row" style={{ gap: 6 }}>
                  <b>{k.label}</b><span className="badge">{k.providerLabel}</span><span className="faint" style={{ fontSize: 12 }}>{k.pricing}</span>
                </div>
                <div className="faint" style={{ fontSize: 12.5, overflowWrap: 'anywhere' }}>Key {k.key_hint} · {k.models.join(' → ')}</div>
                <div style={{ marginTop: 4 }}>
                  <span className={`badge ${tone(k.state)}`}>{k.stateText}</span>
                  {k.checked_at && <span className="faint" style={{ fontSize: 12, marginLeft: 6 }}>checked {when(k.checked_at)}{k.last_ok_at && k.state !== 'ok' ? ` · last worked ${when(k.last_ok_at)}` : ''}</span>}
                  {k.message && k.state !== 'ok' && <div className="faint" style={{ fontSize: 12, marginTop: 2 }}>{k.message}</div>}
                </div>
              </div>
              <div className="row" style={{ gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: 210 }}>
                <button className="btn btn-sm" disabled={!!busy} onClick={() => testOne(k)}>{busy === `t${k.id}` ? 'Testing…' : 'Test'}</button>
                <button className="btn btn-sm" onClick={() => setForm({ id: k.id, provider: k.provider, label: k.label, apiKey: '', models: k.models.join(', '), base_url: k.base_url || '' })}>Edit</button>
                <button className="btn btn-sm btn-ghost" disabled={!!busy} onClick={() => toggle(k)}>{k.enabled ? 'Pause' : 'Resume'}</button>
                <button className="btn btn-sm btn-ghost btn-danger" disabled={!!busy} onClick={() => remove(k)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {form && preset && (
        <Modal title={form.id ? `Edit ${form.label}` : 'Add an AI key'} onClose={() => setForm(null)}
          footer={<><button className="btn" onClick={() => setForm(null)}>Cancel</button><button className="btn btn-primary" form="aikey-form" disabled={busy === 'save'}>{busy === 'save' ? 'Saving & testing…' : form.id ? 'Save & test' : 'Add & test'}</button></>}>
          <form id="aikey-form" className="form-grid" onSubmit={save}>
            <div className="field full">
              <label htmlFor="akp">Provider</label>
              <select id="akp" className="input" value={form.provider} disabled={!!form.id}
                onChange={(e) => { const p = e.target.value; setForm({ ...form, provider: p, models: data.presets[p].models.join(', '), label: form.label }); }}>
                {Object.entries(data.presets).map(([k, p]) => <option key={k} value={k}>{p.label} — {p.pricing}</option>)}
              </select>
              {preset.keyUrl && <span className="hint">Get a key at <a href={preset.keyUrl} target="_blank" rel="noreferrer noopener">{preset.keyUrl.replace(/^https:\/\//, '')}</a></span>}
            </div>
            <div className="field"><label htmlFor="akl">Name</label><input id="akl" className="input" required value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder={`e.g. ${preset.label} — personal account`} /></div>
            <div className="field"><label htmlFor="akk">API key</label><input id="akk" className="input" type="password" autoComplete="new-password" required={!form.id} value={form.apiKey} onChange={(e) => setForm({ ...form, apiKey: e.target.value })} placeholder={form.id ? 'Leave empty to keep the current key' : 'Paste the key'} /><span className="hint">Encrypted. Never shown again.</span></div>
            <div className="field full"><label htmlFor="akm">Models, in order</label><input id="akm" className="input" value={form.models} onChange={(e) => setForm({ ...form, models: e.target.value })} placeholder="model-a, model-b" /><span className="hint">If the first model fails, the next one is tried. Defaults usually work.</span></div>
            {(preset.needsBaseUrl || form.base_url) && <div className="field full"><label htmlFor="akb">Base URL</label><input id="akb" className="input" type="url" required={preset.needsBaseUrl} value={form.base_url} onChange={(e) => setForm({ ...form, base_url: e.target.value })} placeholder="https://api.example.com/v1" /></div>}
          </form>
        </Modal>
      )}
    </div>
  );
}

function Integrations() {
  const { data } = useData<{ youtubeKey: boolean; telegramToken: boolean }>('/accounts/sync-support');
  if (!data) return null;
  const row = (ok: boolean, label: string, how: string) => (
    <li style={{ marginBottom: 4 }}>{ok ? <span className="badge badge-good">Connected</span> : <span className="badge">Not set</span>} {label}{!ok && <span className="faint"> — {how}</span>}</li>
  );
  return (
    <div style={{ borderTop: '1px solid var(--line-2)', paddingTop: 12 }}>
      <h3 style={{ marginBottom: 6 }}>Automatic numbers (official APIs)</h3>
      <ul style={{ margin: 0, paddingLeft: 0, listStyle: 'none', fontSize: 13.5 }}>
        {row(data.youtubeKey, 'YouTube', 'add YOUTUBE_API_KEY on Railway')}
        {row(data.telegramToken, 'Telegram', 'add TELEGRAM_BOT_TOKEN on Railway')}
        <li style={{ marginBottom: 4 }}><span className="badge badge-good">Ready</span> Discord — add the invite code on the account</li>
        <li><span className="badge">Manual</span> Instagram, Facebook, LinkedIn and others — enter numbers in Daily update</li>
      </ul>
    </div>
  );
}

function BackupBox() {
  const toast = useToast();
  const { data, reload } = useData<Status>('/system/status');
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    try { await api.post('/system/backups'); toast('Encrypted backup saved to Cloudflare R2'); reload(); } catch (e) { toast((e as Error).message, true); } finally { setBusy(false); }
  }
  if (!data) return null;
  return (
    <div style={{ borderTop: '1px solid var(--line-2)', paddingTop: 12 }}>
      <h3 style={{ marginBottom: 4 }}>Backups</h3>
      <p className="muted" style={{ fontSize: 13.5 }}>
        {data.storageEnabled
          ? <>An encrypted backup runs every night at 2:00 ({data.timezone}). Last backup: {data.lastBackup ? `${when(data.lastBackup.created_at)} (${bytes(data.lastBackup.size)})` : 'none yet'}.</>
          : 'Connect Cloudflare R2 on Railway to turn on nightly backups.'}
      </p>
      {data.storageEnabled && <button className="btn btn-sm" style={{ marginTop: 8 }} onClick={run} disabled={busy}><DatabaseBackup size={14} /> {busy ? 'Backing up…' : 'Back up now'}</button>}
    </div>
  );
}

interface PersonForm { id?: number; name: string; title: string; can_message_team: boolean; email_notifications: boolean; email: string; notify_email: string; role: Role; permissions: Perm[]; password: string; active?: boolean }
interface PermInfo { permissions: { key: Perm; label: string; desc: string }[]; superAdminOnly: string[] }

function UsersPanel() {
  const toast = useToast();
  const { user, isSuper } = useAuth();
  const { data, reload } = useData<U[]>('/users');
  const [editing, setEditing] = useState<PersonForm | null>(null);
  const [busy, setBusy] = useState(false);
  const removedList = useData<(U & { deleted_at: string })[]>('/users?removed=true');
  const ndas = useData<{ user_id: number; id: number | null; signed_at: string | null; cnic_masked: string | null; resign: { at: string; reason: string | null } | null }[]>(isSuper ? '/nda/signatures' : null);
  const permInfo = useData<PermInfo>('/users/permissions');
  const permLabel = (k: Perm) => permInfo.data?.permissions.find((p) => p.key === k)?.label || k;
  const [viewNda, setViewNda] = useState<{ id: number; name: string } | null>(null);
  const [removing, setRemoving] = useState<U | null>(null);
  const [showRemoved, setShowRemoved] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      if (editing.id) {
        const cur = data!.find((u) => u.id === editing.id)!;
        const body: Record<string, unknown> = { name: editing.name, title: editing.title.trim(), can_message_team: editing.can_message_team, email_notifications: editing.email_notifications };
        if (isSuper) {
          body.notify_email = editing.notify_email.trim();
          if (editing.email.trim().toLowerCase() !== cur.email) body.email = editing.email.trim();
          if (cur.role !== 'admin') {
            if (editing.role !== cur.role) body.role = editing.role;
            body.permissions = editing.role === 'manager' ? editing.permissions : [];
          }
          if (editing.password) body.password = editing.password;
        }
        await api.patch(`/users/${editing.id}`, body);
        toast(`${editing.name} updated`);
      } else {
        await api.post('/users', { name: editing.name, title: editing.title.trim(), can_message_team: editing.can_message_team, email: editing.email.trim(), password: editing.password,
          ...(isSuper ? { notify_email: editing.notify_email.trim(), role: editing.role, permissions: editing.role === 'manager' ? editing.permissions : [] } : { role: 'manager' }) });
        toast(`${editing.name} added. Share the login email and temporary password with them privately.`);
      }
      setEditing(null);
      reload();
    } catch (err) { toast((err as Error).message, true); } finally { setBusy(false); }
  }
  async function remove() {
    if (!removing) return;
    setBusy(true);
    try {
      const r = await api.del<{ openTasks: number }>(`/users/${removing.id}`);
      toast(`${removing.name} removed${r.openTasks ? `. ${r.openTasks} open task${r.openTasks === 1 ? ' is' : 's are'} still assigned to them — reassign in Tasks.` : '.'}`);
      setRemoving(null); reload(); removedList.reload();
    } catch (e) { toast((e as Error).message, true); } finally { setBusy(false); }
  }
  async function unlock(u: U) {
    try { await api.patch(`/users/${u.id}`, {}); toast(`${u.name} can sign in again`); reload(); } catch (e) { toast((e as Error).message, true); }
  }
  async function copyDetails(e: PersonForm) {
    const text = `Growth Desk for RTL\nSign in: ${window.location.origin}\nEmail: ${e.email.trim().toLowerCase()}\nPassword: ${e.password.trim()}\n\nPlease keep these details private.`;
    try { await navigator.clipboard.writeText(text); toast('Sign-in details copied'); } catch { toast('Could not copy. Select the password and copy it manually.', true); }
  }
  async function toggleActive(u: U) {
    try { await api.patch(`/users/${u.id}`, { active: !u.active }); toast(u.active ? `${u.name} disabled` : `${u.name} enabled`); reload(); } catch (e) { toast((e as Error).message, true); }
  }
  const tempPassword = () => {
    const a = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    const r = new Uint32Array(12); crypto.getRandomValues(r);
    return Array.from(r, (n) => a[n % a.length]).join('') + '7';
  };
  const isNew = editing && !editing.id;
  const editingSuper = !!editing?.id && data?.find((u) => u.id === editing.id)?.role === 'admin';
  const togglePerm = (k: Perm) => editing && setEditing({ ...editing, permissions: editing.permissions.includes(k) ? editing.permissions.filter((x) => x !== k) : [...editing.permissions, k] });
  const blank: PersonForm = { name: '', title: '', can_message_team: false, email_notifications: true, email: '', notify_email: '', role: 'manager', permissions: [], password: '' };

  return (
    <div className="panel" style={{ marginBottom: 16 }}>
      <div className="panel-head">
        <div><h2>Team</h2><p>{isSuper
          ? 'Everyone is a member. Open Edit to give someone extra access, such as assigning tasks or managing products. Certificates, letters, NDAs and system settings always stay with you.'
          : 'Add members and update their details. Access and passwords are managed by the super admin.'}</p></div>
        <button className="btn btn-primary" onClick={() => setEditing({ ...blank, password: tempPassword() })}><Plus /> Add person</button>
      </div>
      <div className="table-wrap" style={{ padding: 8 }}>
        <table className="t">
          <thead><tr><th>Name</th><th>Job title</th><th>Login email</th>{isSuper && <th>Notifications to</th>}<th>Access</th><th>Last sign-in</th>{isSuper && <th>NDA</th>}<th>Status</th><th /></tr></thead>
          <tbody>{data?.map((u) => (
            <tr key={u.id}>
              <td><b>{u.name}</b>{u.id === user?.id && <span className="faint"> (you)</span>}</td>
              <td>{u.title || <span className="faint">—</span>}</td>
              <td className="muted">{u.email}</td>
              {isSuper && <td>{u.notify_email || <span className="faint">{u.email}</span>}{u.email_notifications === false && <div><span className="badge badge-warn">Emails off</span></div>}</td>}
              <td>
                {u.role === 'admin' ? <span className="badge badge-good"><ShieldCheck size={13} /> Super admin</span> : ROLE_LABEL[u.role]}
                {u.role === 'manager' && (u.permissions?.length ?? 0) > 0 && (
                  <div className="perm-chips">{u.permissions!.map((k) => <span key={k} className="badge">{permLabel(k)}</span>)}</div>
                )}
              </td>
              <td className="muted">{when(u.last_login_at)}</td>
              {isSuper && <td>{u.role === 'admin' ? <span className="faint">Not needed</span> : (() => { const n = ndas.data?.find((x) => x.user_id === u.id); return n?.id ? <button className="btn btn-sm btn-ghost" onClick={() => setViewNda({ id: n.id!, name: u.name })} title={`CNIC ${n.cnic_masked}`}><ShieldCheck size={14} /> Signed {when(n.signed_at!).split(',')[0]}</button> : n?.resign ? <span className="badge badge-warn" title={n.resign.reason || ''}>Asked to sign again</span> : <span className="badge badge-warn">Pending</span>; })()}</td>}
              <td>{u.locked_until ? <span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}><span className="badge badge-bad" title={`Too many wrong passwords. Unlocks at ${when(u.locked_until)}`}>Locked</span><button className="btn btn-sm" onClick={() => unlock(u)}>Unlock</button></span> : !u.active ? <span className="badge">Disabled</span> : u.must_change_password && u.role === 'admin' ? <span className="badge badge-warn">Must set password</span> : <span className="badge badge-good">Active</span>}</td>
              <td className="r" style={{ whiteSpace: 'nowrap' }}>
                {(isSuper || u.role !== 'admin') && <button className="btn btn-sm" onClick={() => setEditing({ id: u.id, name: u.name, title: u.title || '', can_message_team: Boolean(u.can_message_team), email_notifications: u.email_notifications !== false, email: u.email, notify_email: u.notify_email || '', role: u.role, permissions: u.permissions || [], password: '', active: u.active })}>{isSuper && u.role === 'manager' ? 'Edit & access' : 'Edit'}</button>}
                {u.id !== user?.id && u.role !== 'admin' && (isSuper || !u.permissions?.includes('team.manage')) && <button className="btn btn-sm btn-ghost" onClick={() => toggleActive(u)}>{u.active ? 'Disable' : 'Enable'}</button>}
                {isSuper && u.role !== 'admin' && <button className="btn btn-sm btn-ghost btn-danger" onClick={() => setRemoving(u)} aria-label={`Remove ${u.name}`}><Trash2 size={14} /> Remove</button>}
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {(removedList.data?.length ?? 0) > 0 && (
        <div className="removed-box">
          <button className="btn btn-ghost btn-sm" onClick={() => setShowRemoved((v) => !v)}><UserX size={14} /> {showRemoved ? 'Hide' : 'Show'} removed members ({removedList.data!.length})</button>
          {showRemoved && (
            <div className="table-wrap">
              <table className="t">
                <thead><tr><th>Name</th><th>Job title</th><th>Former login</th><th>Removed</th><th /></tr></thead>
                <tbody>{removedList.data!.map((u) => (
                  <tr key={u.id}>
                    <td><b>{u.name}</b></td>
                    <td className="muted">{u.title || '—'}</td>
                    <td className="muted">{u.email}</td>
                    <td className="muted">{when(u.deleted_at)}</td>
                    <td className="r" style={{ whiteSpace: 'nowrap' }}>
                      <Link className="btn btn-sm" to={`/messages?with=${u.id}`}><MessagesSquare size={14} /> Messages</Link>
                      <Link className="btn btn-sm" to={`/performance?user=${u.id}&period=quarter`}><Gauge size={14} /> Work history</Link>
                    </td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {viewNda && <NdaViewer recordId={viewNda.id} name={viewNda.name} onClose={() => setViewNda(null)} onReset={() => { setViewNda(null); ndas.reload(); }} />}
      {removing && (
        <Modal title={`Remove ${removing.name}?`} onClose={() => setRemoving(null)} footer={
          <><button className="btn" onClick={() => setRemoving(null)}>Cancel</button><button className="btn btn-stop" disabled={busy} onClick={remove}><Trash2 size={15} /> {busy ? 'Removing…' : 'Remove member'}</button></>
        }>
          <div className="stack" style={{ gap: 10 }}>
            <p>{removing.name} will be signed out and can no longer sign in. Their login email can be used for someone else.</p>
            <div className="notice info"><AlertTriangle /><span>Everything they did stays: messages, tasks, comments, time logged and performance history. You can open it any time from <b>Removed members</b>.</span></div>
            <p className="muted small">Open tasks stay assigned to them until you reassign them. To pause access instead, use Disable.</p>
          </div>
        </Modal>
      )}
      {editing && (
        <Modal title={isNew ? 'Add a team member' : `Edit ${editing.name}`} onClose={() => setEditing(null)}
          footer={<>{editing.password && editing.email && <button type="button" className="btn btn-ghost" style={{ marginRight: 'auto' }} onClick={() => copyDetails(editing)}>Copy sign-in details</button>}<button className="btn" onClick={() => setEditing(null)}>Cancel</button><button className="btn btn-primary" form="person-form" disabled={busy}>{busy ? 'Saving…' : isNew ? 'Add person' : 'Save changes'}</button></>}>
          <form id="person-form" className="form-grid" onSubmit={save}>
            <div className="field"><label htmlFor="pnm">Name</label><input id="pnm" className="input" required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="e.g. Maryam Batool" /></div>
            <div className="field"><label htmlFor="pti">Job title</label><input id="pti" className="input" maxLength={100} value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} placeholder="e.g. Marketing Manager" /><span className="hint">Shown on their profile and messages.</span></div>
            <div className="field"><label htmlFor="prl">Role</label>
              {editingSuper
                ? <input id="prl" className="input" value={ROLE_LABEL.admin} disabled />
                : <select id="prl" className="input" value={editing.role} disabled={!isSuper} onChange={(e) => setEditing({ ...editing, role: e.target.value as Role })}>
                    <option value="manager">{ROLE_LABEL.manager}</option><option value="viewer">{ROLE_LABEL.viewer}</option>
                  </select>}
              {!isSuper && <span className="hint">Only the super admin changes roles and access.</span>}
            </div>
            <div className="field"><label htmlFor="pem">Login email</label><input id="pem" type="email" className="input" required value={editing.email} disabled={!isSuper && !isNew} onChange={(e) => setEditing({ ...editing, email: e.target.value })} /><span className="hint">Used to sign in.</span></div>
            {isSuper && <div className="field"><label htmlFor="pne">Notification email</label><input id="pne" type="email" className="input" value={editing.notify_email} onChange={(e) => setEditing({ ...editing, notify_email: e.target.value })} placeholder="Same as login email" /><span className="hint">Tasks, reminders and replies are sent here.</span></div>}
            {isSuper && !editingSuper && editing.role === 'manager' && permInfo.data && (
              <fieldset className="perm-box full">
                <legend>Extra access</legend>
                <p className="hint" style={{ margin: '0 0 8px' }}>Members always see their own tasks, products, messages and documents. Tick anything else they should be able to do.</p>
                {permInfo.data.permissions.map((p) => (
                  <label key={p.key} className="check perm-item">
                    <input type="checkbox" checked={editing.permissions.includes(p.key)} onChange={() => togglePerm(p.key)} />
                    <span><b>{p.label}</b><span className="hint">{p.desc}</span></span>
                  </label>
                ))}
                <details className="perm-only">
                  <summary>Always only you</summary>
                  <ul>{permInfo.data.superAdminOnly.map((x) => <li key={x}>{x}</li>)}</ul>
                </details>
              </fieldset>
            )}
            {isSuper && editing.role === 'viewer' && <p className="hint full">Viewers can look but not change anything, so they can't be given extra access.</p>}
            {!isNew && (
              <label className="check full"><input type="checkbox" checked={editing.email_notifications} onChange={(e) => setEditing({ ...editing, email_notifications: e.target.checked })} /> Email notifications (tasks, comments, deadline reminders). Announcements, meetings and important messages are always emailed.</label>
            )}
            {editing.role !== 'admin' && (
              <label className="check full"><input type="checkbox" checked={editing.can_message_team} onChange={(e) => setEditing({ ...editing, can_message_team: e.target.checked })} /> Can message other team members (the super admin can always be messaged)</label>
            )}
            {(isSuper || isNew) && <div className="field full">
              <label htmlFor="ppw">{isNew ? 'Temporary password' : 'Reset password (optional)'}</label>
              <div className="row" style={{ flexWrap: 'nowrap' }}>
                <input id="ppw" className="input" required={!!isNew} minLength={editing.password ? 10 : undefined} value={editing.password} onChange={(e) => setEditing({ ...editing, password: e.target.value })} placeholder={isNew ? '' : 'Leave empty to keep the current password'} autoComplete="off" />
                <button type="button" className="btn" onClick={() => setEditing({ ...editing, password: tempPassword() })}>Generate</button>
              </div>
              <span className="hint">{editing.role === 'admin'
                ? (isNew ? 'Share it privately — they choose their own password at first sign-in.' : 'They choose a new one at next sign-in.')
                : (isNew ? 'Share it privately. Only the super admin can change it later.' : 'The new password works immediately; their other sessions are signed out.')}</span>
            </div>}
          </form>
        </Modal>
      )}
    </div>
  );
}

const ACTIONS: Record<string, string> = {
  'login.success': 'Signed in', 'login.failed': 'Failed sign-in', 'snapshots.saved': 'Saved daily numbers', 'metrics.saved': 'Saved business numbers',
  'account.created': 'Added account', 'account.updated': 'Edited account', 'account.deleted': 'Deleted account', 'account.imported': 'Imported accounts',
  'report.generated': 'Generated report', 'report.downloaded': 'Downloaded report', 'file.uploaded': 'Uploaded file', 'file.downloaded': 'Downloaded file',
  'user.created': 'Added user', 'user.updated': 'Updated user', 'backup.created': 'Ran backup', 'snapshots.exported': 'Exported CSV',
};

function AuditPanel() {
  const { data } = useData<Audit[]>('/users/audit?limit=60');
  return (
    <div className="panel">
      <div className="panel-head"><div><h2>Activity log</h2><p>Every sign-in, change and download, newest first.</p></div></div>
      <div className="table-wrap" style={{ padding: 8, maxHeight: 420, overflowY: 'auto' }}>
        <table className="t">
          <thead><tr><th>When</th><th>Who</th><th>What</th><th>IP</th></tr></thead>
          <tbody>{data?.map((a) => (
            <tr key={a.id}>
              <td className="muted" style={{ whiteSpace: 'nowrap' }}>{when(a.created_at)}</td>
              <td>{a.user_name || '—'}</td>
              <td>{a.action === 'login.failed' ? <span className="badge badge-bad">{ACTIONS[a.action]}</span> : ACTIONS[a.action] || a.action}{a.entity_id && <span className="faint"> #{a.entity_id}</span>}</td>
              <td className="faint num">{a.ip}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}

const NDA_CHANGED = 'nda-changed';
const fileName = (name: string, at: string) => `NDA-${name.replace(/[^\w]+/g, '-')}-${at.slice(0, 10)}.pdf`;
const longDate = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

interface NdaRecord {
  id: number; user_id: number; version: string; full_name: string; role_title: string | null; cnic_masked: string | null; phone: string | null;
  signed_at: string; superseded_at: string | null; reset_reason: string | null; user_name: string; email: string; removed: boolean;
  status: 'current' | 'replaced' | 'old_version';
}
interface NdaUnsigned { user_id: number; user_name: string; email: string; title: string | null; active: boolean; resign: { at: string; reason: string | null } | null }
type NdaFilter = 'all' | 'current' | 'replaced' | 'old_version' | 'unsigned';
const STATUS_LABEL: Record<NdaRecord['status'], string> = { current: 'Current', replaced: 'Replaced', old_version: 'Earlier version' };

/** Admin: every NDA ever signed (current, replaced, earlier versions, removed members) and who still has to sign. */
function NdaRecords() {
  const toast = useToast();
  const { data, reload } = useData<{ version: string; records: NdaRecord[]; unsigned: NdaUnsigned[] }>('/nda/records');
  const [filter, setFilter] = useState<NdaFilter>('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<NdaRecord | null>(null);
  useEffect(() => { const f = () => reload(); window.addEventListener(NDA_CHANGED, f); return () => window.removeEventListener(NDA_CHANGED, f); }, [reload]);

  const counts = useMemo(() => {
    const r = data?.records || [];
    return { all: r.length, current: r.filter((x) => x.status === 'current').length, replaced: r.filter((x) => x.status === 'replaced').length, old_version: r.filter((x) => x.status === 'old_version').length, unsigned: data?.unsigned.length || 0 };
  }, [data]);
  const term = q.trim().toLowerCase();
  const match = (...v: (string | null)[]) => !term || v.some((x) => x?.toLowerCase().includes(term));
  const rows = (data?.records || []).filter((r) => (filter === 'all' || r.status === filter) && match(r.full_name, r.user_name, r.email, r.role_title));
  const unsigned = (data?.unsigned || []).filter((u) => match(u.user_name, u.email, u.title));
  const tabs: [NdaFilter, string][] = [['all', 'All signed'], ['current', 'Current'], ['replaced', 'Replaced'], ['old_version', 'Earlier version'], ['unsigned', 'Not signed yet']];

  return (
    <div className="panel" style={{ marginBottom: 16 }}>
      <div className="panel-head">
        <div><h2><ShieldCheck size={18} style={{ verticalAlign: -3 }} /> NDA records</h2><p>Every signed agreement, including replaced copies, earlier versions and removed members. Only admins can see this list; each team member sees only their own.</p></div>
      </div>
      <div className="nda-rec-bar">
        <div className="seg" role="tablist" aria-label="Filter agreements">
          {tabs.map(([k, l]) => (
            <button key={k} role="tab" aria-selected={filter === k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l} <span className="seg-n">{counts[k]}</span></button>
          ))}
        </div>
        <label className="nda-rec-search"><Search size={15} /><input className="input" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </div>
      {!data ? <Loading /> : filter === 'unsigned' ? (
        unsigned.length === 0 ? <p className="muted panel-pad">Everyone has signed the current agreement.</p> : (
          <div className="table-wrap" style={{ padding: 8 }}>
            <table className="t">
              <thead><tr><th>Name</th><th>Job title</th><th>Login email</th><th>Status</th></tr></thead>
              <tbody>{unsigned.map((u) => (
                <tr key={u.user_id}>
                  <td><b>{u.user_name}</b>{!u.active && <span className="faint"> (disabled)</span>}</td>
                  <td className="muted">{u.title || '—'}</td>
                  <td className="muted">{u.email}</td>
                  <td>{u.resign ? <span className="badge badge-warn" title={u.resign.reason || ''}>Asked to sign again</span> : <span className="badge badge-warn">Not signed yet</span>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )
      ) : rows.length === 0 ? <p className="muted panel-pad">{term ? 'No agreements match your search.' : 'No agreements here yet.'}</p> : (
        <div className="table-wrap" style={{ padding: 8 }}>
          <table className="t">
            <thead><tr><th>Signed by</th><th>Role</th><th>CNIC</th><th>Signed on</th><th>Version</th><th>Status</th><th /></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <td><b>{r.full_name}</b>{r.removed ? <div><span className="badge">Removed member</span></div> : r.full_name !== r.user_name && <div className="faint small">Account: {r.user_name}</div>}</td>
                <td className="muted">{r.role_title || '—'}</td>
                <td className="muted num" style={{ whiteSpace: 'nowrap' }}>{r.cnic_masked || '—'}</td>
                <td className="muted" style={{ whiteSpace: 'nowrap' }}>{longDate(r.signed_at)}</td>
                <td className="faint num" style={{ whiteSpace: 'nowrap' }}>{r.version}</td>
                <td>
                  <span className={`badge ${r.status === 'current' ? 'badge-good' : r.status === 'replaced' ? 'badge-warn' : ''}`}>{STATUS_LABEL[r.status]}</span>
                  {r.status === 'replaced' && r.superseded_at && <div className="faint small" title={r.reset_reason || ''}>{longDate(r.superseded_at)}{r.reset_reason ? ` · ${r.reset_reason}` : ''}</div>}
                </td>
                <td className="r" style={{ whiteSpace: 'nowrap' }}>
                  <button className="btn btn-sm" onClick={() => setOpen(r)}>View</button>
                  <button className="btn btn-sm btn-ghost" onClick={() => download(`/nda/record/${r.id}/pdf`, fileName(r.full_name, r.signed_at)).catch((e) => toast(e.message, true))} aria-label={`Download PDF for ${r.full_name}`}><Download size={14} /> PDF</button>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {open && <NdaViewer recordId={open.id} name={open.full_name} onClose={() => setOpen(null)} onReset={() => { setOpen(null); reload(); }} />}
    </div>
  );
}

/** Admin: one signed agreement (any version or status), with download and, for the current one, "ask to sign again". */
function NdaViewer({ recordId, name, onClose, onReset }: { recordId: number; name: string; onClose: () => void; onReset: () => void }) {
  const toast = useToast();
  const { data, error } = useData<SignedNda & { current: boolean; superseded_at: string | null; reset_reason: string | null }>(`/nda/record/${recordId}`);
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  async function reset() {
    if (!data) return;
    setBusy(true);
    try {
      await api.post(`/nda/user/${data.user_id}/reset`, { reason: reason.trim() || undefined });
      toast(`${name} must sign again before continuing`);
      window.dispatchEvent(new Event(NDA_CHANGED));
      onReset();
    } catch (e) { toast((e as Error).message, true); } finally { setBusy(false); }
  }
  return (
    <Modal title={`Confidentiality agreement — ${name}`} onClose={onClose} wide footer={
      asking ? (
        <><button className="btn" onClick={() => setAsking(false)}>Back</button>
          <button className="btn btn-stop" disabled={busy} onClick={reset}>{busy ? 'Sending…' : 'Ask to sign again'}</button></>
      ) : (
        <>{data?.current && <button className="btn btn-ghost btn-danger" style={{ marginRight: 'auto' }} onClick={() => setAsking(true)}>Ask to sign again</button>}
          <button className="btn" disabled={!data} onClick={() => data && download(`/nda/record/${recordId}/pdf`, fileName(data.full_name, data.signed_at)).catch((e) => toast(e.message, true))}><Download size={15} /> Download PDF</button>
          <button className="btn btn-primary" onClick={onClose}>Close</button></>
      )
    }>
      {asking ? (
        <div className="stack" style={{ gap: 12 }}>
          <p>{name} will be stopped at the agreement and must sign it again before using Growth Desk. If they are using it right now, this happens within a few seconds.</p>
          <div className="field">
            <label htmlFor="rr">What needs correcting? <span className="faint">(shown to them)</span></label>
            <textarea id="rr" className="input" rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. CNIC number does not match the CNIC image" autoFocus />
          </div>
          <p className="faint small">Their current signed copy is kept on record. Their earlier details are filled in for them, and they upload the CNIC images and signature again.</p>
        </div>
      ) : error ? <p className="err-text">{error}</p> : !data ? <Loading /> : (
        <>
          {!data.current && (
            <div className="notice warn" style={{ marginBottom: 12 }}>
              <AlertTriangle />
              <span>{data.superseded_at
                ? <>This copy was replaced on {longDate(data.superseded_at)}{data.reset_reason ? ` (reason: ${data.reset_reason.replace(/[.!?]*\s*$/, '')})` : ''}. It is kept for the record.</>
                : <>Signed on an earlier version of the agreement ({data.version}). The text below is exactly what was signed.</>}</span>
            </div>
          )}
          <div className="nda-paper"><NdaLetter title="Non-Disclosure and Confidentiality Agreement" sections={data.sections} signed={data} /></div>
        </>
      )}
    </Modal>
  );
}

/** Team member: their own signed agreement. */
function MyNda() {
  const toast = useToast();
  const { data } = useData<{ signed: boolean; title: string; signature: SignedNda | null }>('/nda');
  const [open, setOpen] = useState(false);
  if (!data?.signed || !data.signature) return null;
  return (
    <div className="panel panel-pad" style={{ marginBottom: 16 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div><h2>My confidentiality agreement</h2><p className="muted" style={{ marginTop: 4 }}>Signed on {new Date(data.signature.signed_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.</p></div>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn" onClick={() => setOpen(true)}>View</button>
          <button className="btn" onClick={() => download('/nda/pdf', 'NDA.pdf').catch((e) => toast(e.message, true))}><Download size={15} /> Download PDF</button>
        </div>
      </div>
      {open && <Modal title={data.title} onClose={() => setOpen(false)} wide footer={<button className="btn btn-primary" onClick={() => setOpen(false)}>Close</button>}><div className="nda-paper"><NdaLetter title={data.title} sections={data.signature.sections} signed={data.signature} /></div></Modal>}
    </div>
  );
}
