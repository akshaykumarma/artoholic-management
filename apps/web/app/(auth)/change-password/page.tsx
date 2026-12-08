import { Suspense } from 'react';
import { requirePageAuth } from '@/lib/server-auth';
import BrandLogo from '@/components/BrandLogo';
import ChangePasswordForm from './ChangePasswordForm';

export const dynamic = 'force-dynamic';

export default async function ChangePasswordPage() {
  await requirePageAuth();
  return (
    <main className="auth">
      <div>
        <BrandLogo size="large" />
        <Suspense>
          <ChangePasswordForm />
        </Suspense>
      </div>
    </main>
  );
}
