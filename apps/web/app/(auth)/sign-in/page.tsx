import { Suspense } from 'react';
import SignInForm from './SignInForm';
import BrandLogo from '@/components/BrandLogo';

export default function SignInPage() {
  return (
    <main className="auth">
      <div>
      <BrandLogo size="large" />
      <Suspense>
        <SignInForm />
      </Suspense>
      </div>
    </main>
  );
}
