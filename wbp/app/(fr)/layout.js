// Racine du site public en français (servi à la racine : /, /catalog, /product/…).
import { SiteShell, siteMetadata, siteViewport } from '@/app/_site/shell';

export const dynamic = 'force-dynamic';
export const metadata = siteMetadata('fr');
export const viewport = siteViewport;

export default function FrenchLayout({ children }) {
  return <SiteShell lang="fr">{children}</SiteShell>;
}
