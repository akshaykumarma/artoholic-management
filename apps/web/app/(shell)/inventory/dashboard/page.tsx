import { t } from '@artoholic/shared';
import { notFound } from 'next/navigation';
import { requirePageAuth, can } from '@/lib/server-auth';
import AdminDashboard from '@/components/AdminDashboard';
import { dashboard } from '@/server/dashboard';

export default async function InventoryDashboardPage() {
  const auth = await requirePageAuth();
  if (!can(auth, 'stock.approve')) notFound();
  return (
    <>
      <div className="page-head"><h1>{t('invdash.title')}</h1></div>
      <AdminDashboard initial={await dashboard()} />
    </>
  );
}
