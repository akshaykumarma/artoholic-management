import type { ReactNode } from 'react';
import Link from 'next/link';
import { buildMenu, t } from '@artoholic/shared';
import { redirect } from 'next/navigation';
import { requirePageAuth } from '@/lib/server-auth';
import SignOutButton from '@/components/SignOutButton';
import BrandLogo from '@/components/BrandLogo';
import UnreadBadge from '@/components/UnreadBadge';
import NavLinks from '@/components/NavLinks';
import ShellFrame from '@/components/ShellFrame';
import { unreadCount } from '@/server/notifications/centre';

export const dynamic = 'force-dynamic';

export default async function ShellLayout({ children }: { children: ReactNode }) {
  const auth = await requirePageAuth();
  if (auth.user.mustChangePassword) redirect('/change-password');
  const menu = buildMenu(auth.user.roles, 'web');
  const unread = await unreadCount(auth);
  const initials = auth.user.fullName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
  return (
    <ShellFrame
      brand={<Link href="/" className="brand-link" aria-label={`${t('app.name')} · ${t('module.home')}`}><BrandLogo /></Link>}
      user={<><span className="avatar" aria-hidden="true">{initials}</span><span className="topbar__name">{auth.user.fullName}</span></>}
      nav={<>
        <NavLinks
          items={menu.map((m) => ({ moduleId: m.moduleId, path: m.path, label: t(m.labelKey) }))}
          badges={{ notifications: <UnreadBadge initial={unread} /> }}
        />
        <SignOutButton />
      </>}
    >
      {children}
    </ShellFrame>
  );
}
