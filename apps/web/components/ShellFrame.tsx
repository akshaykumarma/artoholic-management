'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { t } from '@artoholic/shared';

/** Top bar + side menu; on phones the menu slides in from the left behind a menu button. */
export default function ShellFrame({ brand, user, nav, children }: { brand: ReactNode; user: ReactNode; nav: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [open]);
  return (
    <div className={`shell${open ? ' nav-open' : ''}`}>
      <header className="topbar">
        <button type="button" className="menu-button" aria-label={t('common.menu')} aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen(!open)}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
        {brand}
        <div className="topbar__user">{user}</div>
      </header>
      <nav className="nav" id="main-nav" aria-label="Main">{nav}</nav>
      {open ? <div className="nav-scrim" aria-hidden="true" onClick={() => setOpen(false)} /> : null}
      <main className="main">{children}</main>
    </div>
  );
}
