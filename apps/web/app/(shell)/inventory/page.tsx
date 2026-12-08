import Link from 'next/link';
import { formatQuantity, t } from '@artoholic/shared';
import { requirePageAuth, can } from '@/lib/server-auth';
import Forbidden from '@/components/Forbidden';
import { listItems } from '@/server/catalogue/items';
import { categoryOptions } from '@/server/catalogue/categories';
import InventoryFilters from './InventoryFilters';

export const dynamic = 'force-dynamic';

export default async function InventoryPage({ searchParams }: { searchParams: { q?: string; belowMinimum?: string; categoryId?: string } }) {
  const auth = await requirePageAuth();
  if (!can(auth, 'catalogue.view')) return <Forbidden />;
  const uuid = /^[0-9a-f-]{36}$/i.test(searchParams.categoryId ?? '') ? searchParams.categoryId : undefined;
  const [{ items }, categories] = await Promise.all([
    listItems({ q: searchParams.q, categoryId: uuid, belowMinimum: searchParams.belowMinimum === 'true' }), categoryOptions()
  ]);
  return (
    <section className="card table-card">
      <h2>{t('inv.items')}</h2>
      <p style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        {can(auth, 'catalogue.manage') ? <Link href="/inventory/new">{t('inv.newItem')}</Link> : null}
        {can(auth, 'catalogue.manage') ? <Link href="/inventory/categories">{`${t('inv.categories')} · ${t('inv.units')}`}</Link> : null}
        {can(auth, 'catalogue.manage') ? <Link href="/inventory/import">{t('inv.import')}</Link> : null}
        {can(auth, 'stock.view') ? <Link href="/warehouses">{t('inv.warehouses')}</Link> : null}
        {can(auth, 'stock.approve') ? <Link href="/inventory/approvals">{t('inv.approvals')}</Link> : null}
      </p>
      <InventoryFilters categories={categories} q={searchParams.q ?? ''} categoryId={uuid ?? ''} belowMinimum={searchParams.belowMinimum === 'true'} />
      <table className="responsive">
        <thead><tr><th>{t('inv.code')}</th><th>{t('inv.name')}</th><th>{t('inv.category')}</th><th>{t('inv.available')}</th><th>{t('inv.onHand')}</th></tr></thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id}>
              <td data-label={t('inv.code')}>{i.code}</td>
              <td data-label={t('inv.name')}><Link href={`/inventory/items/${i.id}`}>{i.name}</Link></td>
              <td data-label={t('inv.category')}>{i.categoryName}</td>
              <td data-label={t('inv.available')}>{formatQuantity(i.available, i.unitCode)}</td>
              <td data-label={t('inv.onHand')}>{formatQuantity(i.onHand, i.unitCode)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
