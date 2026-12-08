import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import { t } from '@artoholic/shared';
import BrandMark from './BrandMark';

const CANDIDATES = ['logo.svg', 'logo.png', 'logo.jpg', 'logo.webp'];

/** The logo file in apps/web/public/brand/, if one has been added. */
function logoFile(): string | null {
  for (const name of CANDIDATES) {
    try {
      if (fs.existsSync(path.join(process.cwd(), 'public', 'brand', name))) return `/brand/${name}`;
    } catch { /* fall through */ }
  }
  return null;
}

/** The Artoholic logo (owner, 2026-12-08). Falls back to the text wordmark until the file is added. */
export default function BrandLogo({ size = 'bar' }: { size?: 'bar' | 'large' }) {
  const src = logoFile();
  if (!src) return <BrandMark withTagline={size === 'large'} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={t('app.name')} className={`brand-logo brand-logo--${size}`} />;
}
