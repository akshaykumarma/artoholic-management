import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import { t } from '@artoholic/shared';
import BrandMark from './BrandMark';

const EXT = ['svg', 'png', 'jpg', 'webp'];

/**
 * The logo file in apps/web/public/brand/, if one has been added. The top bar prefers logo-mark.* (the logo
 * without the tagline, which would be unreadable at bar height); the sign-in pages use the full logo.*.
 */
function logoFile(size: 'bar' | 'large'): string | null {
  const names = [...(size === 'bar' ? EXT.map((e) => `logo-mark.${e}`) : []), ...EXT.map((e) => `logo.${e}`)];
  for (const name of names) {
    try {
      if (fs.existsSync(path.join(process.cwd(), 'public', 'brand', name))) return `/brand/${name}`;
    } catch { /* fall through */ }
  }
  return null;
}

/** The Artoholic logo (owner, 2026-12-08). Falls back to the text wordmark until the file is added. */
export default function BrandLogo({ size = 'bar' }: { size?: 'bar' | 'large' }) {
  const src = logoFile(size);
  if (!src) return <BrandMark withTagline={size === 'large'} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={t('app.name')} className={`brand-logo brand-logo--${size}`} />;
}
