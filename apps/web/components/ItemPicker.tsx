'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { t } from '@artoholic/shared';
import { api } from '@/lib/api';

export type CategoryOpt = { id: string; label: string };
export type PickedItem = { id: string; label: string; categoryName?: string | null; available?: string };
type ApiItem = { id: string; code: string; name: string; categoryName: string | null; available: string; unitCode: string | null };

/**
 * Search an item by typing (code or name) with suggestions, narrowed by category (owner, 2026-12-08).
 * Calls GET /api/v1/catalogue/items, so it is not limited to the first page of the catalogue.
 */
export default function ItemPicker({ id, label, value, categories, onChange, showAvailable = true, clearOnPick = false }: {
  id: string; label: string; value: PickedItem | null; categories: CategoryOpt[];
  onChange: (item: PickedItem | null) => void; showAvailable?: boolean; clearOnPick?: boolean;
}) {
  const listId = useId();
  const [q, setQ] = useState(value?.label ?? '');
  const [cat, setCat] = useState('');
  const [open, setOpen] = useState(false);
  const [hits, setHits] = useState<ApiItem[]>([]);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => { setQ(value?.label ?? ''); }, [value?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const typed = value && q === value.label ? '' : q.trim();
    const h = setTimeout(() => {
      const p = new URLSearchParams();
      if (typed) p.set('q', typed);
      if (cat) p.set('categoryId', cat);
      setLoading(true);
      void api.get<{ items: ApiItem[] }>(`/api/v1/catalogue/items?${p.toString()}`)
        .then((r) => { setHits(r.items.slice(0, 20)); setActive(0); })
        .catch(() => setHits([]))
        .finally(() => setLoading(false));
    }, 200);
    return () => clearTimeout(h);
  }, [q, cat, open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const close = (e: MouseEvent) => { if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const pick = (x: ApiItem) => {
    const item = { id: x.id, label: `${x.code} · ${x.name}`, categoryName: x.categoryName, available: x.available };
    onChange(item);
    setQ(clearOnPick ? '' : item.label);
    setOpen(false);
  };

  return (
    <div className="picker" ref={wrap}>
      <label htmlFor={id}>{label}</label>
      <div className="picker__row">
        <select aria-label={t('item.allCategories')} className="picker__cat" value={cat} onChange={(e) => { setCat(e.target.value); setOpen(true); }}>
          <option value="">{t('item.allCategories')}</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <div className="picker__field">
          <input
            id={id} role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list" autoComplete="off"
            placeholder={t('item.search')} value={q}
            onFocus={() => setOpen(true)}
            onChange={(e) => { setQ(e.target.value); setOpen(true); if (value && !clearOnPick) onChange(null); }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, hits.length - 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
              else if (e.key === 'Enter' && open && hits[active]) { e.preventDefault(); pick(hits[active]); }
              else if (e.key === 'Escape') setOpen(false);
            }}
          />
          {open ? (
            <ul id={listId} role="listbox" className="picker__list">
              {hits.map((x, i) => (
                <li key={x.id} role="option" aria-selected={i === active} className={i === active ? 'active' : ''}
                  onMouseDown={(e) => { e.preventDefault(); pick(x); }} onMouseEnter={() => setActive(i)}>
                  <span className="picker__name">{`${x.code} · ${x.name}`}</span>
                  <span className="picker__meta">{[x.categoryName, showAvailable ? x.available.replace(/\.?0+$/, '') : null].filter(Boolean).join(' · ')}</span>
                </li>
              ))}
              {!loading && hits.length === 0 ? <li className="picker__none">{t('item.noMatch')}</li> : null}
            </ul>
          ) : null}
        </div>
      </div>
    </div>
  );
}
