'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { t } from '@artoholic/shared';

type Opt = { id: string; label: string };

/** Chips + type-to-filter list for picking several people (owner, 2026-12-08). */
export default function MultiSelect({ id, label, options, value, onChange }: {
  id: string; label: string; options: Opt[]; value: string[]; onChange: (ids: string[]) => void;
}) {
  const listId = useId();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const chosen = value.map((v) => options.find((o) => o.id === v)).filter((o): o is Opt => !!o);
  const left = options.filter((o) => !value.includes(o.id) && o.label.toLowerCase().includes(q.trim().toLowerCase()));

  useEffect(() => {
    const close = (e: MouseEvent) => { if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  const add = (o: Opt) => { onChange([...value, o.id]); setQ(''); setActive(0); };

  return (
    <div className="picker multi" ref={wrap}>
      <label htmlFor={id}>{label}</label>
      <div className="multi__box" onClick={() => document.getElementById(id)?.focus()}>
        {chosen.map((o) => (
          <span key={o.id} className="chip">
            {o.label}
            <button type="button" aria-label={t('multi.remove', { name: o.label })} onClick={(e) => { e.stopPropagation(); onChange(value.filter((v) => v !== o.id)); }}>{'×'}</button>
          </span>
        ))}
        <input
          id={id} role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list" autoComplete="off"
          placeholder={chosen.length ? '' : t('multi.placeholder')} value={q}
          onFocus={() => setOpen(true)}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, left.length - 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
            else if (e.key === 'Enter' && open && left[active]) { e.preventDefault(); add(left[active]); }
            else if (e.key === 'Backspace' && !q && value.length) onChange(value.slice(0, -1));
            else if (e.key === 'Escape') setOpen(false);
          }}
        />
      </div>
      {open ? (
        <ul id={listId} role="listbox" aria-multiselectable="true" className="picker__list">
          {left.map((o, i) => (
            <li key={o.id} role="option" aria-selected={false} className={i === active ? 'active' : ''}
              onMouseDown={(e) => { e.preventDefault(); add(o); }} onMouseEnter={() => setActive(i)}>
              {o.label}
            </li>
          ))}
          {left.length === 0 ? <li className="picker__none">{t('multi.none')}</li> : null}
        </ul>
      ) : null}
    </div>
  );
}
