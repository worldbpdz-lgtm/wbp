import '@/styles/qr.css';
import { getSettings, getBrandList } from '@/lib/queries';
import { brandLogo } from '@/lib/logos';
import LinksPage from '@/components/qr/LinksPage';

// Page ouverte par le QR code imprimé : wbp-dz.com/qr.
// Hors du layout public (pas d'en-tête, de pied de page ni de pop-up
// newsletter) : c'est une carte de visite, elle doit s'ouvrir vite et seule.
export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'World Business Plus — Tous nos liens',
  description: 'WhatsApp, téléphone, site web, catalogue, réseaux sociaux et itinéraire de World Business Plus (Dahua Algérie), Kouba — Alger.',
  alternates: { canonical: '/qr' },
  openGraph: {
    title: 'World Business Plus — Tous nos liens',
    description: 'Sécurité · Réseaux · Affichage — Dahua Algérie',
    images: [{ url: '/icon-512.png', width: 512, height: 512 }],
  },
};

export const viewport = { themeColor: '#FF5A1F', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default async function QrPage() {
  const [settings, brandRows] = await Promise.all([getSettings(), getBrandList()]);
  // Logos réels des marques (upload /admin/brands, sinon /public/logos/brands).
  const brands = brandRows.map((b) => ({ id: b.id, name: b.name, logo: brandLogo(b) }));
  return <LinksPage links={settings.links} contact={settings.contact} whatsapp={settings.whatsapp} brands={brands} />;
}
