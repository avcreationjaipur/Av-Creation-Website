'use client';
import { useCallback, useEffect, useState } from 'react';
import { templateHTML, type Template } from '@/lib/core/label';
import { useLabelSettings } from '@/lib/label-client';
import { Icon } from '@/components/icons';
import { Designer, SAMPLE, newTemplate } from './designer';
import { LabelSettingsView } from './view';

interface Hist { id: string; at: string; user: string; count: number; codes: string[] }
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });

export function LabelDesignerTabs({ canEdit }: { canEdit: boolean }) {
  const [tab, setTab] = useState<'design' | 'saved' | 'settings' | 'history'>('design');
  const [s, reload] = useLabelSettings(); const [cur, setCur] = useState<Template>(() => newTemplate()); const [hist, setHist] = useState<Hist[]>([]); const [msg, setMsg] = useState('');
  const loadHist = useCallback(async () => { const r = await fetch('/api/records/printed'); if (r.ok) setHist(await r.json()); }, []);
  useEffect(() => { if (tab === 'history') loadHist(); }, [tab, loadHist]);
  const list = s.templates ?? [];
  async function put(body: Record<string, unknown>, ok: string) {
    const r = await fetch('/api/settings', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? ok : j.error ?? 'Could not save.'); if (r.ok) await reload();
  }
  const del = (t: Template) => { if (confirm(`Delete template "${t.name}"?`)) put({ templates: list.filter(x => x.id !== t.id), ...(s.defaultPreset === 'tpl:' + t.id ? { defaultPreset: 'b50x25' } : {}) }, 'Template deleted.'); };
  const dup = (t: Template) => put({ templates: [...list, { ...t, id: 't' + Math.random().toString(36).slice(2, 10), name: (t.name + ' copy').slice(0, 40) }] }, 'Template copied.');
  const edit = (t: Template) => { setCur(t); setTab('design'); };
  return (
    <>
      <div className="tabs wide" role="tablist">
        <button role="tab" aria-selected={tab === 'design'} className={tab === 'design' ? 'on' : ''} onClick={() => setTab('design')}><Icon name="edit" size={16} /> Design Label</button>
        <button role="tab" aria-selected={tab === 'saved'} className={tab === 'saved' ? 'on' : ''} onClick={() => setTab('saved')}><Icon name="labels" size={16} /> Saved Templates ({list.length})</button>
        <button role="tab" aria-selected={tab === 'settings'} className={tab === 'settings' ? 'on' : ''} onClick={() => setTab('settings')}><Icon name="settings" size={16} /> Label Settings</button>
        <button role="tab" aria-selected={tab === 'history'} className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}><Icon name="clock" size={16} /> Print History</button>
      </div>
      {tab === 'design' && <Designer initial={cur} canEdit={canEdit} onSaved={reload} />}
      {tab === 'saved' && <div className="card"><div className="card-head"><h2>Saved Templates</h2>{canEdit && <button className="btn btn-rose btn-sm" style={{ marginLeft: 'auto' }} onClick={() => { setCur(newTemplate()); setTab('design'); }}><Icon name="plus" size={15} /> New template</button>}</div>
        {msg && <div className="msg info show">{msg}</div>}
        {!list.length ? <p className="sub">No saved templates yet. Design a label and press Save Template.</p> : <div className="tplgrid">{list.map(t => (
          <div className="tplcard" key={t.id}>
            <div className="tplprev" style={{ width: t.w * 3.2, height: t.h * 3.2 }}><div style={{ transform: 'scale(.847)', transformOrigin: '0 0', width: t.w + 'mm', height: t.h + 'mm' }} dangerouslySetInnerHTML={{ __html: templateHTML(SAMPLE, t, s.shopName, '').html }} /></div>
            <b>{t.name}</b> {s.defaultPreset === 'tpl:' + t.id && <span className="pill green">Default</span>}<small className="sub">{t.w} × {t.h} mm · {t.elements.length} elements</small>
            <div className="row" style={{ gap: 6 }}><button className="btn btn-soft btn-sm" onClick={() => edit(t)}>Edit</button>{canEdit && <><button className="btn btn-soft btn-sm" onClick={() => dup(t)}>Copy</button><button className="btn btn-soft btn-sm" disabled={s.defaultPreset === 'tpl:' + t.id} onClick={() => put({ defaultPreset: 'tpl:' + t.id }, `"${t.name}" is now the default label.`)}>Make default</button><button className="btn btn-soft btn-sm" onClick={() => del(t)}>Delete</button></>}</div>
          </div>))}</div>}
      </div>}
      {tab === 'settings' && <LabelSettingsView canEdit={canEdit} />}
      {tab === 'history' && <div className="card"><h2>Print History</h2><p className="sub">Each time labels are sent to the printer. Latest 200. Owner / Admin see everyone, others see their own.</p>
        <div className="tbl-wrap"><table className="stack"><thead><tr><th>#</th><th>Date &amp; Time</th><th>User</th><th className="num">Codes printed</th><th>Codes</th></tr></thead>
          <tbody>{hist.map((h, i) => <tr key={h.id}><td data-l="#">{i + 1}</td><td data-l="When">{when(h.at)}</td><td data-l="User">{h.user}</td><td className="num" data-l="Codes">{h.count}</td><td className="mono" data-l="List">{h.codes.join(', ')}{h.count > h.codes.length ? ' …' : ''}</td></tr>)}
            {!hist.length && <tr className="empty-row"><td colSpan={5}>No prints recorded yet.</td></tr>}</tbody></table></div></div>}
    </>
  );
}
