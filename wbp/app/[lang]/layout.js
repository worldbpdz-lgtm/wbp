// Racine du site public en arabe (/ar/…) et en anglais (/en/…).
// Une valeur inconnue (/xyz) est rendue avec la coque française, puis la page
// elle-même répond 404 (voir langOf() dans app/_site/pages.js).
import { SiteShell, siteMetadata, siteViewport } from '@/app/_site/shell';
import { PREFIXED_LANGS } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const viewport = siteViewport;

const pick = (l) => (PREFIXED_LANGS.includes(l) ? l : 'fr');

export async function generateMetadata({ params }) {
  const { lang } = await params;
  return siteMetadata(pick(lang));
}

export default async function LocalizedLayout({ children, params }) {
  const { lang } = await params;
  return <SiteShell lang={pick(lang)}>{children}</SiteShell>;
}
