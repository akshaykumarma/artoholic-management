'use client';
import { useRouter } from 'next/navigation';
import { t } from '@artoholic/shared';
import ItemPicker, { type CategoryOpt } from '@/components/ItemPicker';

/** Find an item by typing (suggestions jump straight to it) or filter the list by category (owner, 2026-12-08). */
export default function InventoryFilters({ categories, q, categoryId, belowMinimum }: {
  categories: CategoryOpt[]; q: string; categoryId: string; belowMinimum: boolean;
}) {
  const router = useRouter();
  return (
    <div className="filters">
      <div className="filters__find">
        <ItemPicker id="find-item" label={t('item.pick')} categories={categories} value={null}
          onChange={(x) => { if (x) router.push(`/inventory/items/${x.id}`); }} />
      </div>
      <form method="get" role="search" className="filters__form">
        <div className="grow">
          <label htmlFor="q">{t('inv.search')}</label>
          <input id="q" name="q" type="search" defaultValue={q} />
        </div>
        <div>
          <label htmlFor="cat">{t('inv.category')}</label>
          <select id="cat" name="categoryId" defaultValue={categoryId} onChange={(e) => e.currentTarget.form?.requestSubmit()}>
            <option value="">{t('item.allCategories')}</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </div>
        <label className="check">
          <input type="checkbox" name="belowMinimum" value="true" defaultChecked={belowMinimum} />
          {t('inv.belowMinimum')}
        </label>
        <button type="submit">{t('inv.searchButton')}</button>
      </form>
    </div>
  );
}
