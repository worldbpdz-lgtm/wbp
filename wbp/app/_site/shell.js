// ============================================================================
// Coque commune des pages publiques (racine de mise en page).
// ----------------------------------------------------------------------------
// Le site public a deux racines : (fr) pour le français à la racine et
// [lang] pour /ar et /en. Chacune rend ce composant, qui pose <html lang dir>
// dès le rendu serveur — Google et le navigateur reçoivent directement une page
// arabe en RTL, sans bascule après chargement.
// ============================================================================
import '@/app/globals.css';
import { Suspense } from 'react';
import AppProvider from '@/components/AppProvider';
import Analytics from '@/components/Analytics';
import Tracking from '@/components/Tracking';
import { getCatalog, getSettings, getAiPublic } from '@/lib/queries';
import { dict } from '@/lib/i18n';
import { SITE_URL, BRAND, IS_WBP, orgJsonLd, ldJson } from '@/lib/seo';
import { GSC_VERIFICATION } from '@/lib/site';

const DESCRIPTIONS = {
  wbp: {
    fr: "World Business Plus (WBP), organisme agréé par l'État à Kouba (Alger) : caméras de surveillance Dahua, alarmes Ajax, contrôle d'accès, interphones, écrans interactifs MAXHUB, réseau UniFi. Devis sous 24 h.",
    ar: 'World Business Plus (WBP)، هيئة معتمدة من الدولة بالقبة (الجزائر العاصمة): كاميرات مراقبة Dahua، أجهزة إنذار Ajax، التحكم في الوصول، الإنترفون، شاشات MAXHUB التفاعلية، شبكات UniFi. عرض سعر خلال 24 ساعة.',
    en: 'World Business Plus (WBP), a state-approved company in Kouba (Algiers): Dahua CCTV cameras, Ajax alarms, access control, intercoms, MAXHUB interactive displays, UniFi networking. Quotes within 24 h.',
  },
  cn: {
    fr: 'Central Network : équipements de sécurité, réseau et affichage en Algérie — caméras, alarmes, WiFi professionnel, écrans interactifs. Devis rapide, livraison et installation.',
    ar: 'Central Network: معدات الأمن والشبكات والعرض في الجزائر — كاميرات، أجهزة إنذار، واي فاي احترافي، شاشات تفاعلية. عرض سعر سريع وتوصيل وتركيب.',
    en: 'Central Network: security, networking and display equipment in Algeria — cameras, alarms, business WiFi, interactive displays. Fast quotes, delivery and installation.',
  },
};

const OG_LOCALE = { fr: 'fr_DZ', ar: 'ar_DZ', en: 'en_US' };

export function siteMetadata(lang = 'fr') {
  const suffix = BRAND.suffix[lang] || BRAND.suffix.fr;
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: suffix, template: `%s | ${suffix}` },
    description: (DESCRIPTIONS[IS_WBP ? 'wbp' : 'cn'])[lang],
    applicationName: BRAND.name,
    icons: {
      icon: [
        { url: '/icon-32.png', sizes: '32x32', type: 'image/png' },
        { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
        { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      ],
      apple: [{ url: '/apple-icon.png', sizes: '180x180', type: 'image/png' }],
    },
    openGraph: { type: 'website', siteName: BRAND.name, locale: OG_LOCALE[lang] },
    twitter: { card: 'summary_large_image' },
    formatDetection: { telephone: false },
    ...(GSC_VERIFICATION ? { verification: { google: GSC_VERIFICATION } } : {}),
  };
}

export const siteViewport = { themeColor: '#FF5A1F' };

export async function SiteShell({ lang = 'fr', children }) {
  const [catalog, settings, ai] = await Promise.all([getCatalog(), getSettings(), getAiPublic()]);
  // Le navigateur reçoit le catalogue entier (recherche instantanée, filtres) :
  // on retire ce que seule la fiche produit affiche — elle le reçoit à part —
  // pour alléger chaque page de plusieurs dizaines de Ko.
  const lite = { ...catalog, products: catalog.products.map(({ specs, tag, ...p }) => p) };
  const t = dict[lang] || dict.fr;
  return (
    <html lang={lang} dir={t.dir} data-theme="light" suppressHydrationWarning>
      <body data-cards="shadow" data-motion="on">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(orgJsonLd(settings, lang)) }} />
        {/* Suspense : AppProvider lit les paramètres d'URL (useSearchParams).
            Sur les pages 404, Next bascule ce sous-arbre en rendu navigateur ;
            sans frontière, c'est tout le document qui basculait (balise <html>
            sans lang/dir). Les pages normales restent entièrement rendues au
            serveur. */}
        <Suspense fallback={null}>
          <AppProvider catalog={lite} settings={settings} ai={ai} lang={lang}>
            <Analytics />
            {children}
          </AppProvider>
        </Suspense>
        <Tracking />
      </body>
    </html>
  );
}
