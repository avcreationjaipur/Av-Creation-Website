'use client';
/** Dialog using the original tool's .modal styles. */
export function Modal({ title, children, buttons }: { title: string; children: React.ReactNode; buttons: { text: string; onClick: () => void; cls?: string }[] }) {
  return (
    <div className="modal-bg show" onClick={e => { if (e.target === e.currentTarget) buttons[0]?.onClick(); }}>
      <div className="modal" role="dialog" aria-modal="true">
        <h3>{title}</h3><div className="mbody">{children}</div>
        <div className="row">{buttons.map(b => <button key={b.text} className={'btn ' + (b.cls ?? 'btn-outline')} onClick={b.onClick}>{b.text}</button>)}</div>
      </div>
    </div>
  );
}
