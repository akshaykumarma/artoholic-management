import BrandLogo from '@/components/BrandLogo';
import ForgotForm from './ForgotForm';

export default function ForgotPage() {
  return (
    <main className="auth">
      <div>
        <BrandLogo size="large" />
        <ForgotForm />
      </div>
    </main>
  );
}
