// ============================================================================
// Pages publiques partagées par les deux arbres de routes :
//   app/(fr)/…        → français, à la racine   (/catalog, /product/…)
//   app/[lang]/…      → arabe et anglais        (/ar/catalog, /en/product/…)
// Chaque fichier de route se contente de réexporter l'objet correspondant.
// ============================================================================
import { notFound, permanentRedirect } from 'next/navigation';
import Home from '@/components/pages/Home';
import Catalog from '@/components/pages/Catalog';
import Brands from '@/components/pages/Brands';
import About from '@/components/pages/About';
import Contact from '@/components/pages/Contact';
import Product from '@/components/pages/Product';
import SeoBlock from '@/app/_site/seo-block';
import { getCatalog, getProduct, getProductIndex, getReviews } from '@/lib/queries';
import { CATEGORY_SEO, BRAND_SEO, BRAND_SEO_DEFAULT } from '@/lib/seo-content';
import {
  DEFAULT_LANG, PREFIXED_LANGS, IS_WBP, BRAND, alternates, localize, paths, abs, absUrl, ldJson,
  catIdFromSlug, brandIdFromSlug, productIdFromParam, guessProductFromLegacy,
  productTitle, productDescription, productAbout, productJsonLd, breadcrumbJsonLd, websiteJsonLd,
  truncate, cta, siteSuffix,
} from '@/lib/seo';

// ── utilitaires ─────────────────────────────────────────────────────────────
async function langOf(params) {
  const p = (await params) || {};
  if (!p.lang) return DEFAULT_LANG;
  if (!PREFIXED_LANGS.includes(p.lang)) notFound();
  return p.lang;
}
const safeDecode = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
// notFound() levé dans generateMetadata court-circuite la page 404 du site
// (Next affiche alors sa page par défaut). Les métadonnées d'une page absente
// se contentent donc d'un titre « introuvable » : c'est la page elle-même qui
// lève notFound() et affiche notre 404 traduite. Les redirections passent.
const NOT_FOUND = { fr: 'Page introuvable', ar: 'الصفحة غير موجودة', en: 'Page not found' };
function safeMeta(fn) {
  return async (args) => {
    try { return await fn(args); } catch (e) {
      if (String(e?.digest || '').startsWith('NEXT_HTTP_ERROR_FALLBACK')) {
        const p = (await args?.params) || {};
        return { title: NOT_FOUND[p.lang] || NOT_FOUND.fr, robots: { index: false, follow: true } };
      }
      throw e;
    }
  };
}
const Ld = ({ data }) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(data) }} />;

const HOME = { fr: 'Accueil', ar: 'الرئيسية', en: 'Home' };
const CATALOG = { fr: 'Catalogue', ar: 'الكتالوج', en: 'Catalogue' };
const BRANDS = { fr: 'Marques', ar: 'العلامات التجارية', en: 'Brands' };

function meta(lang, path, { title, description, absolute = false, image, noindex = false } = {}) {
  const m = {
    title: absolute ? { absolute: title } : title,
    description,
    alternates: alternates(path, lang),
    openGraph: {
      title: absolute ? title : `${title} | ${siteSuffix(lang)}`,
      description,
      url: abs(localize(path, lang)),
      ...(image ? { images: [{ url: absUrl(image) }] } : {}),
    },
  };
  if (noindex) m.robots = { index: false, follow: true };
  return m;
}

// ── Accueil ─────────────────────────────────────────────────────────────────
const HOME_META = {
  wbp: {
    fr: { t: 'WBP Algérie | Caméras de surveillance, alarmes, écrans interactifs', d: "World Business Plus, organisme agréé par l'État à Kouba (Alger) : vidéosurveillance Dahua, alarmes Ajax, contrôle d'accès, interphones, écrans MAXHUB, réseau UniFi. Devis sous 24 h, stock permanent, installation et SAV." },
    ar: { t: 'WBP الجزائر | كاميرات المراقبة، أجهزة الإنذار، الشاشات التفاعلية', d: 'World Business Plus، هيئة معتمدة من الدولة بالقبة (الجزائر العاصمة): كاميرات مراقبة Dahua، أجهزة إنذار Ajax، التحكم في الوصول، الإنترفون، شاشات MAXHUB وشبكات UniFi. عرض سعر خلال 24 ساعة، مخزون دائم، تركيب وخدمة ما بعد البيع.' },
    en: { t: 'WBP Algeria | CCTV cameras, alarms, interactive displays', d: 'World Business Plus, a state-approved company in Kouba (Algiers): Dahua CCTV, Ajax alarms, access control, intercoms, MAXHUB displays, UniFi networking. Quotes within 24 h, permanent stock, installation and after-sales support.' },
  },
  cn: {
    fr: { t: 'Central Network | Sécurité, réseau et affichage en Algérie', d: 'Central Network : caméras de surveillance, alarmes, WiFi professionnel et écrans interactifs en Algérie. Devis rapide, livraison et installation.' },
    ar: { t: 'Central Network | الأمن والشبكات والعرض في الجزائر', d: 'Central Network: كاميرات المراقبة، أجهزة الإنذار، الواي فاي الاحترافي والشاشات التفاعلية في الجزائر. عرض سعر سريع، توصيل وتركيب.' },
    en: { t: 'Central Network | Security, networking and displays in Algeria', d: 'Central Network: CCTV, alarms, business WiFi and interactive displays in Algeria. Fast quotes, delivery and installation.' },
  },
};

export const home = {
  generateMetadata: safeMeta(async ({ params }) => {
    const lang = await langOf(params);
    const m = HOME_META[IS_WBP ? 'wbp' : 'cn'][lang];
    return meta(lang, '/', { title: m.t, description: m.d, absolute: true, image: '/icon-512.png' });
  }),
  async Page({ params }) {
    const lang = await langOf(params);
    return (<><Ld data={websiteJsonLd(lang)} /><Home /></>);
  },
};

// ── Catalogue (tous produits, recherche) ────────────────────────────────────
const CAT_META = {
  fr: (n) => ({ t: `Catalogue sécurité, réseau et affichage — ${n} références`, d: `Parcourez ${n} références : caméras de surveillance, alarmes, contrôle d'accès, interphones, écrans interactifs, réseau et stockage. ${cta('fr')}` }),
  ar: (n) => ({ t: `كتالوج الأمن والشبكات والعرض — ${n} مرجعاً`, d: `تصفّح ${n} مرجعاً: كاميرات المراقبة، أجهزة الإنذار، التحكم في الوصول، الإنترفون، الشاشات التفاعلية، الشبكات والتخزين. ${cta('ar')}` }),
  en: (n) => ({ t: `Security, networking and display catalogue — ${n} products`, d: `Browse ${n} products: CCTV cameras, alarms, access control, intercoms, interactive displays, networking and storage. ${cta('en')}` }),
};

export const catalog = {
  generateMetadata: safeMeta(async ({ params, searchParams }) => {
    const lang = await langOf(params);
    const sp = (await searchParams) || {};
    const { products } = await getCatalog();
    const m = CAT_META[lang](products.length);
    // Une recherche ou un filtre combiné n'est pas une page à indexer : la
    // version canonique reste /catalog (ou la page catégorie/marque dédiée).
    const filtered = ['q', 'brand', 'sort', 'cat', 'sub'].some((k) => sp[k]);
    return meta(lang, '/catalog', { title: m.t, description: m.d, noindex: filtered });
  }),
  async Page({ params, searchParams }) {
    const lang = await langOf(params);
    const sp = (await searchParams) || {};
    // Ancienne forme /catalog?cat=cameras → page catégorie dédiée (301).
    const keys = Object.keys(sp).filter((k) => sp[k]);
    if (sp.cat && keys.every((k) => k === 'cat' || k === 'sub')) {
      const { categories } = await getCatalog();
      if (categories.some((c) => c.id === sp.cat)) {
        permanentRedirect(localize(paths.category(sp.cat), lang) + (sp.sub ? `?sub=${encodeURIComponent(sp.sub)}` : ''));
      }
    }
    if (sp.brand && keys.length === 1) {
      const { brands } = await getCatalog();
      if (brands.some((b) => b.id === sp.brand)) permanentRedirect(localize(paths.brand(sp.brand), lang));
    }
    return (
      <>
        <Ld data={breadcrumbJsonLd([{ name: HOME[lang], path: localize('/', lang) }, { name: CATALOG[lang], path: localize('/catalog', lang) }])} />
        <Catalog />
      </>
    );
  },
};

// ── Page catégorie ──────────────────────────────────────────────────────────
async function resolveCategory(params) {
  const lang = await langOf(params);
  const { cat: slug } = await params;
  const data = await getCatalog();
  const id = catIdFromSlug(safeDecode(slug), data.categories);
  if (!id) notFound();
  const cat = data.categories.find((c) => c.id === id);
  return { lang, id, cat, data };
}

export const category = {
  generateMetadata: safeMeta(async ({ params, searchParams }) => {
    const { lang, id, cat, data } = await resolveCategory(params);
    const sp = (await searchParams) || {};
    const seo = IS_WBP ? CATEGORY_SEO[id]?.[lang] : null;
    const n = data.products.filter((p) => p.cat === id).length;
    const name = cat[lang] || cat.fr;
    const title = seo?.h2 ? truncate(seo.h2, 58) : `${name} — ${({ fr: 'Algérie', ar: 'الجزائر', en: 'Algeria' })[lang]}`;
    const lead = seo?.p?.[0] || (cat.blurb?.[lang] || cat.blurb?.fr || '');
    const description = truncate(`${lead} ${n ? `(${n} ${({ fr: 'références', ar: 'مرجعاً', en: 'products' })[lang]}) ` : ''}${cta(lang)}`, 165);
    return meta(lang, paths.category(id), { title, description, image: cat.image_url, noindex: !!sp.sub });
  }),
  async Page({ params }) {
    const { lang, id, cat, data } = await resolveCategory(params);
    const seo = IS_WBP ? CATEGORY_SEO[id]?.[lang] : null;
    const inCat = data.products.filter((p) => p.cat === id);
    const brandIds = [...new Set(inCat.map((p) => p.brand).filter(Boolean))];
    const brandLinks = data.brands.filter((b) => brandIds.includes(b.id)).map((b) => ({ href: localize(paths.brand(b.id), lang), label: b.name }));
    const catLinks = data.categories.filter((c) => c.id !== id).map((c) => ({ href: localize(paths.category(c.id), lang), label: c[lang] || c.fr }));
    const name = cat[lang] || cat.fr;
    return (
      <>
        <Ld data={breadcrumbJsonLd([
          { name: HOME[lang], path: localize('/', lang) },
          { name: CATALOG[lang], path: localize('/catalog', lang) },
          { name, path: localize(paths.category(id), lang) },
        ])} />
        <Catalog />
        <SeoBlock lang={lang} title={seo?.h2} paragraphs={seo?.p || []} list={seo?.list || []}
          brandLinks={brandLinks} catLinks={catLinks} contactHref={localize('/contact', lang)} />
      </>
    );
  },
};

// ── Marques ─────────────────────────────────────────────────────────────────
const BRANDS_META = {
  fr: { t: 'Marques partenaires — Dahua, Ajax, MAXHUB, Ubiquiti', d: `Les marques distribuées et installées par ${BRAND.name} en Algérie : Dahua, Ajax, MAXHUB, Ubiquiti UniFi, IMOU, Seagate, Western Digital, Apollo. ${cta('fr')}` },
  ar: { t: 'العلامات الشريكة — Dahua وAjax وMAXHUB وUbiquiti', d: `العلامات التي توزّعها وتركّبها ${BRAND.name} في الجزائر: Dahua وAjax وMAXHUB وUbiquiti UniFi وIMOU وSeagate وWestern Digital وApollo. ${cta('ar')}` },
  en: { t: 'Partner brands — Dahua, Ajax, MAXHUB, Ubiquiti', d: `Brands distributed and installed by ${BRAND.name} in Algeria: Dahua, Ajax, MAXHUB, Ubiquiti UniFi, IMOU, Seagate, Western Digital, Apollo. ${cta('en')}` },
};

export const brands = {
  generateMetadata: safeMeta(async ({ params }) => {
    const lang = await langOf(params);
    const m = BRANDS_META[lang];
    return meta(lang, '/brands', { title: m.t, description: m.d });
  }),
  async Page({ params }) {
    const lang = await langOf(params);
    return (
      <>
        <Ld data={breadcrumbJsonLd([{ name: HOME[lang], path: localize('/', lang) }, { name: BRANDS[lang], path: localize('/brands', lang) }])} />
        <Brands />
      </>
    );
  },
};

async function resolveBrand(params) {
  const lang = await langOf(params);
  const { brand: slug } = await params;
  const data = await getCatalog();
  const id = brandIdFromSlug(safeDecode(slug), data.brands);
  if (!id) notFound();
  return { lang, id, b: data.brands.find((x) => x.id === id), data };
}

const BRAND_TITLE = {
  fr: (b) => (b.id === 'dahua' && IS_WBP ? 'Dahua Algérie — partenaire agréé Dahua Technology' : `${b.name} Algérie — distributeur ${b.short || b.name}`),
  ar: (b) => (b.id === 'dahua' && IS_WBP ? 'Dahua الجزائر — شريك معتمد لـ Dahua Technology' : `${b.name} الجزائر — موزّع ${b.short || b.name}`),
  en: (b) => (b.id === 'dahua' && IS_WBP ? 'Dahua Algeria — authorised Dahua Technology partner' : `${b.name} Algeria — ${b.short || b.name} distributor`),
};

export const brand = {
  generateMetadata: safeMeta(async ({ params }) => {
    const { lang, b, data } = await resolveBrand(params);
    const n = data.products.filter((p) => p.brand === b.id).length;
    const text = (IS_WBP && BRAND_SEO[b.id]?.[lang]) || (b.desc?.[lang] || b.desc?.fr || '');
    const description = truncate(`${text} ${IS_WBP ? '' : cta(lang)}`.trim() || BRAND_SEO_DEFAULT[lang](b.name, n), 165);
    return meta(lang, paths.brand(b.id), { title: truncate(BRAND_TITLE[lang](b), 60), description, image: b.logo_url });
  }),
  async Page({ params }) {
    const { lang, b, data } = await resolveBrand(params);
    const mine = data.products.filter((p) => p.brand === b.id);
    const catIds = [...new Set(mine.map((p) => p.cat).filter(Boolean))];
    const catLinks = data.categories.filter((c) => catIds.includes(c.id)).map((c) => ({ href: localize(paths.category(c.id), lang), label: c[lang] || c.fr }));
    const brandLinks = data.brands.filter((x) => x.id !== b.id).map((x) => ({ href: localize(paths.brand(x.id), lang), label: x.name }));
    const paragraphs = [b.desc?.[lang] || b.desc?.fr, IS_WBP ? (BRAND_SEO[b.id]?.[lang] || BRAND_SEO_DEFAULT[lang](b.name, mine.length)) : null].filter(Boolean);
    return (
      <>
        <Ld data={breadcrumbJsonLd([
          { name: HOME[lang], path: localize('/', lang) },
          { name: BRANDS[lang], path: localize('/brands', lang) },
          { name: b.name, path: localize(paths.brand(b.id), lang) },
        ])} />
        <Catalog />
        <SeoBlock lang={lang} title={BRAND_TITLE[lang](b)} paragraphs={paragraphs}
          brandLinks={brandLinks} catLinks={catLinks} contactHref={localize('/contact', lang)} />
      </>
    );
  },
};

// ── Fiche produit ───────────────────────────────────────────────────────────
async function resolveProduct(params) {
  const lang = await langOf(params);
  const { id: raw } = await params;
  const param = safeDecode(raw);
  const [index, data] = await Promise.all([getProductIndex(), getCatalog()]);
  const id = productIdFromParam(param, index);
  if (!id) {
    // Ancienne URL d'un ancien site (/product/sirene-exterieure-sans-fil-192) :
    // redirection permanente vers le produit le plus proche, sinon 404.
    const guess = guessProductFromLegacy(param, index.filter((p) => p.active !== false), data.brands);
    if (guess) permanentRedirect(localize(paths.product(guess, data.brands.find((b) => b.id === guess.brand)), lang));
    notFound();
  }
  const product = await getProduct(id);
  if (!product) notFound();
  const b = data.brands.find((x) => x.id === product.brand) || null;
  const cat = data.categories.find((c) => c.id === product.cat) || null;
  const path = paths.product(product, b);
  if (`/product/${param}` !== path) permanentRedirect(localize(path, lang));
  return { lang, product, b, cat, path };
}

export const product = {
  generateMetadata: safeMeta(async ({ params }) => {
    const { lang, product: p, b, cat, path } = await resolveProduct(params);
    return meta(lang, path, {
      title: productTitle(p, b, cat, lang),
      description: productDescription(p, b, cat, lang),
      image: p.image_url,
      noindex: p.active === false,
    });
  }),
  async Page({ params }) {
    const { lang, product: p, b, cat, path } = await resolveProduct(params);
    const reviews = await getReviews(p.id);
    return (
      <>
        <Ld data={productJsonLd(p, b, cat, lang, reviews)} />
        <Ld data={breadcrumbJsonLd([
          { name: HOME[lang], path: localize('/', lang) },
          ...(cat ? [{ name: cat[lang] || cat.fr, path: localize(paths.category(cat.id), lang) }] : [{ name: CATALOG[lang], path: localize('/catalog', lang) }]),
          { name: p.name, path: localize(path, lang) },
        ])} />
        <Product product={p} initialReviews={reviews} about={productAbout(p, b, cat, lang)} />
      </>
    );
  },
};

// ── À propos / Contact ──────────────────────────────────────────────────────
const ABOUT_META = {
  fr: { t: `À propos de ${BRAND.name} — sécurité et réseau en Algérie`, d: IS_WBP ? "World Business Plus, SARL agréée par l'État basée à Kouba (Alger) : import, distribution et installation d'équipements de sécurité pour les entreprises et institutions algériennes depuis plus de 7 ans." : `${BRAND.name} : équipements de sécurité, réseau et affichage en Algérie.` },
  ar: { t: `من نحن — ${BRAND.name}، الأمن والشبكات في الجزائر`, d: IS_WBP ? 'World Business Plus، شركة ذات مسؤولية محدودة معتمدة من الدولة بالقبة (الجزائر العاصمة): استيراد وتوزيع وتركيب معدات الأمن للشركات والمؤسسات الجزائرية منذ أكثر من 7 سنوات.' : `${BRAND.name}: معدات الأمن والشبكات والعرض في الجزائر.` },
  en: { t: `About ${BRAND.name} — security and networking in Algeria`, d: IS_WBP ? 'World Business Plus, a state-approved SARL based in Kouba (Algiers): import, distribution and installation of security equipment for Algerian companies and institutions for over 7 years.' : `${BRAND.name}: security, networking and display equipment in Algeria.` },
};
const CONTACT_META = {
  fr: { t: 'Contact et devis — Kouba, Alger', d: IS_WBP ? 'Contactez World Business Plus : Cité DNC G8, Garidi 1, Kouba, Alger. WhatsApp 0560 01 82 06, commercial@wbp-dz.com. Dimanche–jeudi 8h30–17h00. Devis sous 24 h.' : `Contactez ${BRAND.name} pour un devis rapide.` },
  ar: { t: 'اتصل بنا واطلب عرض سعر — القبة، الجزائر العاصمة', d: IS_WBP ? 'اتصل بـ World Business Plus: حي DNC G8، قاريدي 1، القبة، الجزائر العاصمة. واتساب 0560 01 82 06، commercial@wbp-dz.com. من الأحد إلى الخميس 8:30–17:00. عرض سعر خلال 24 ساعة.' : `اتصل بـ ${BRAND.name} للحصول على عرض سعر سريع.` },
  en: { t: 'Contact and quotes — Kouba, Algiers', d: IS_WBP ? 'Contact World Business Plus: Cité DNC G8, Garidi 1, Kouba, Algiers. WhatsApp +213 560 01 82 06, commercial@wbp-dz.com. Sunday–Thursday 8:30–17:00. Quotes within 24 h.' : `Contact ${BRAND.name} for a fast quote.` },
};

export const about = {
  generateMetadata: safeMeta(async ({ params }) => {
    const lang = await langOf(params);
    return meta(lang, '/about', { title: ABOUT_META[lang].t, description: ABOUT_META[lang].d });
  }),
  async Page({ params }) { await langOf(params); return <About />; },
};

export const contact = {
  generateMetadata: safeMeta(async ({ params }) => {
    const lang = await langOf(params);
    return meta(lang, '/contact', { title: CONTACT_META[lang].t, description: CONTACT_META[lang].d });
  }),
  async Page({ params }) { await langOf(params); return <Contact />; },
};

// ── Anciennes adresses (ancien site) ────────────────────────────────────────
// /category/videosurveillance?page=5, /category/affichage/ecran-led-… : Google
// les a encore en index. Redirection permanente vers la page la plus proche.
const LEGACY_CATS = [
  [/video|camera|surveillance|nvr|xvr|cctv/, 'cameras'],
  [/alarme-incendie|incendie|fire|detection-inc/, 'fire'],
  [/alarme|intrusion|ajax/, 'alarm'],
  [/acces|access|pointage/, 'access'],
  [/interphon|visiophon|intercom/, 'intercom'],
  [/affichage|ecran|display|maxhub|led/, 'displays'],
  [/reseau|network|wifi|switch|unifi/, 'network'],
  [/stockage|disque|storage|hdd/, 'storage'],
];
export const legacyCategory = {
  async Page({ params }) {
    const lang = await langOf(params);
    const { slug = [] } = await params;
    const segs = (Array.isArray(slug) ? slug : [slug]).map(safeDecode);
    const data = await getCatalog();
    const last = segs[segs.length - 1];
    if (segs.length > 1 && last) {
      const guess = guessProductFromLegacy(last, data.products, data.brands);
      if (guess) permanentRedirect(localize(paths.product(guess, data.brands.find((b) => b.id === guess.brand)), lang));
    }
    const first = (segs[0] || '').toLowerCase();
    const hit = LEGACY_CATS.find(([re]) => re.test(first));
    if (hit && data.categories.some((c) => c.id === hit[1])) permanentRedirect(localize(paths.category(hit[1]), lang));
    permanentRedirect(localize('/catalog', lang));
  },
};
