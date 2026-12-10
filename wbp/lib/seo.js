// ============================================================================
// SEO — URLs, langues, titres, descriptions et données structurées.
// ----------------------------------------------------------------------------
// Ce module est importé côté serveur ET côté navigateur : il ne contient que
// des fonctions pures (aucun accès base de données, aucun secret).
//
// Langues : le français est servi à la racine (/catalog…), l'arabe et
// l'anglais sous un préfixe (/ar/catalog…, /en/catalog…). Chaque langue a sa
// propre URL indexable, reliée aux deux autres par les balises hreflang.
// ============================================================================
import { SITE } from '@/lib/site';

export const LANGS = ['fr', 'ar', 'en'];
export const DEFAULT_LANG = 'fr';
export const PREFIXED_LANGS = ['ar', 'en'];
export const isLang = (l) => LANGS.includes(l);

// ── Domaine canonique ───────────────────────────────────────────────────────
// wbp-dz.com redirige vers www.wbp-dz.com : la version www est donc la seule
// à déclarer en canonical, sinon Google reçoit une URL qui redirige.
const CANONICAL = {
  wbp: 'https://www.wbp-dz.com',
  cn: 'https://central-network.dz',
};
export const SITE_URL = (process.env.NEXT_PUBLIC_CANONICAL_URL || CANONICAL[SITE] || CANONICAL.wbp).replace(/\/+$/, '');

// ── Identité du site (les deux sites partagent le même code) ────────────────
const BRANDS = {
  wbp: {
    name: 'World Business Plus',
    short: 'WBP',
    legal: 'SARL World Business Plus',
    suffix: { fr: 'WBP Algérie', ar: 'WBP الجزائر', en: 'WBP Algeria' },
    place: { fr: 'Kouba, Alger', ar: 'القبة، الجزائر العاصمة', en: 'Kouba, Algiers' },
    logo: '/icon-512.png',
    // Profils publics officiels (vérifiés sur Google le 09/12/2026).
    sameAs: [
      'https://www.facebook.com/100064070048324',
      'https://www.instagram.com/world.business.plus/',
      'https://maps.google.com/?cid=839318572284243627',
    ],
  },
  cn: {
    name: 'Central Network',
    short: 'Central Network',
    legal: 'Central Network',
    suffix: { fr: 'Central Network', ar: 'Central Network', en: 'Central Network' },
    place: { fr: 'Alger', ar: 'الجزائر العاصمة', en: 'Algiers' },
    logo: '/icon-512.png',
  },
};
export const BRAND = BRANDS[SITE] || BRANDS.wbp;
export const IS_WBP = SITE !== 'cn';

// ── Slugs ───────────────────────────────────────────────────────────────────
export function slugify(s = '') {
  return String(s)
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[’'`]/g, ' ')
    .toLowerCase()
    .replace(/&/g, ' et ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

// Identifiant de catégorie → segment d'URL lisible (mots-clés en français,
// la langue de recherche majoritaire en Algérie pour ces produits).
export const CAT_SLUGS = {
  cameras: 'videosurveillance',
  alarm: 'alarme-intrusion',
  access: 'controle-acces',
  intercom: 'interphonie-video',
  displays: 'ecrans-interactifs-affichage',
  fire: 'alarme-incendie',
  network: 'reseau-wifi',
  storage: 'stockage-disques-durs',
  autres: 'accessoires',
};
export const catSlug = (id) => CAT_SLUGS[id] || slugify(id);
export function catIdFromSlug(slug, categories = []) {
  const s = String(slug || '').toLowerCase();
  const hit = Object.entries(CAT_SLUGS).find(([, v]) => v === s);
  if (hit && (!categories.length || categories.some((c) => c.id === hit[0]))) return hit[0];
  const byId = categories.find((c) => c.id === s || slugify(c.id) === s);
  return byId ? byId.id : null;
}
export const brandSlug = (id) => slugify(id);
export const brandIdFromSlug = (slug, brands = []) => {
  const b = brands.find((x) => brandSlug(x.id) === String(slug || '').toLowerCase());
  return b ? b.id : null;
};

const cleanCode = (code) => {
  const c = String(code || '').trim();
  return c && c !== '-' ? c : '';
};
const tokens = (x) => slugify(x).split('-').filter(Boolean);
/**
 * Référence « affichable » : une vraie référence (DH-IPC-HFW2541S-S, NVR5216-EI…),
 * pas une désignation saisie dans le champ référence (« Kit alarme Dahua »).
 * Une référence dont tous les mots figurent déjà dans le nom est redondante.
 */
function shownCode(p) {
  const c = cleanCode(p.code);
  if (!c) return '';
  const words = c.split(/\s+/);
  const nameTok = new Set(tokens(p.name));
  if (tokens(c).every((w) => nameTok.has(w))) return '';
  // Une désignation saisie comme référence n'apporte que ses mots absents du nom.
  const refLike = words.length === 1 || (words.length <= 2 && /\d/.test(c));
  return refLike ? c : '';
}
/** Marque à afficher en tête, sauf si le texte qui suit commence déjà par elle. */
function brandPrefix(brand, rest) {
  const b = brand?.short || '';
  if (!b) return '';
  return tokens(rest)[0] === tokens(b)[0] ? '' : b;
}

/**
 * Segment d'URL d'un produit : marque + référence + désignation + identifiant.
 *   « dahua-dh-ipc-hfw2541s-s-camera-bullet-ip-5mp-fix-2-8mm-wizsense-r0029 »
 * L'identifiant final garantit l'unicité et permet de retrouver le produit même
 * si sa désignation change (l'ancienne URL redirige alors vers la nouvelle).
 */
export function productSlug(p, brand) {
  const idPart = slugify(p.id);
  const raw = [brand?.short || brand?.name || '', cleanCode(p.code), p.name].join(' ');
  const seen = new Set(idPart.split('-'));
  const words = [];
  let len = 0;
  for (const w of slugify(raw).split('-')) {
    if (!w || seen.has(w)) continue;
    if (len + w.length + 1 > 64 && words.length >= 3) break;
    seen.add(w); words.push(w); len += w.length + 1;
  }
  // Pas de chiffre isolé en fin de slug (« …-fix-2 » coupé dans « 2.8mm »).
  while (words.length > 3 && /^\d$/.test(words[words.length - 1])) words.pop();
  return [...words, idPart].filter(Boolean).join('-');
}

/** Retrouve l'identifiant produit à partir d'un segment d'URL (slug ou ancien id brut). */
export function productIdFromParam(param, products) {
  const raw = decodeURIComponent(String(param || ''));
  const direct = products.find((p) => p.id === raw);
  if (direct) return direct.id;
  const s = raw.toLowerCase();
  const bySuffix = new Map(products.map((p) => [slugify(p.id), p.id]));
  // Le suffixe peut lui-même contenir des tirets (identifiants « slug ») : on
  // essaie chaque découpage en partant de la fin, le plus long gagnant.
  const parts = s.split('-');
  for (let i = 0; i < parts.length; i++) {
    const suffix = parts.slice(i).join('-');
    if (bySuffix.has(suffix)) return bySuffix.get(suffix);
  }
  return null;
}

/**
 * Anciennes URL de l'ancien site (/product/sirene-exterieure-sans-fil-192) :
 * on cherche le produit dont la désignation partage le plus de mots.
 */
export function guessProductFromLegacy(param, products, brands = []) {
  const words = slugify(decodeURIComponent(String(param || ''))).split('-')
    .filter((w) => w && !/^\d+$/.test(w));
  if (words.length < 2) return null;
  const want = new Set(words);
  let best = null; let bestScore = 0;
  for (const p of products) {
    const b = brands.find((x) => x.id === p.brand);
    const have = new Set(slugify(`${b?.short || ''} ${p.code} ${p.name}`).split('-').filter(Boolean));
    let inter = 0; want.forEach((w) => { if (have.has(w)) inter++; });
    const score = inter / Math.max(want.size, 1);
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return bestScore >= 0.75 ? best : null;
}

// ── Chemins localisés ───────────────────────────────────────────────────────
/** « /catalog » + « ar » → « /ar/catalog » ; le français reste à la racine. */
export function localize(path, lang = DEFAULT_LANG) {
  const p = path.startsWith('/') ? path : `/${path}`;
  if (!PREFIXED_LANGS.includes(lang)) return p;
  return p === '/' ? `/${lang}` : `/${lang}${p}`;
}
/** Retire le préfixe de langue : « /ar/catalog » → { lang: 'ar', path: '/catalog' }. */
export function splitLang(pathname = '/') {
  const m = pathname.match(/^\/(ar|en)(?=\/|$)/);
  if (!m) return { lang: DEFAULT_LANG, path: pathname || '/' };
  return { lang: m[1], path: pathname.slice(m[0].length) || '/' };
}

export const paths = {
  home: () => '/',
  catalog: () => '/catalog',
  category: (catId) => `/catalog/${catSlug(catId)}`,
  brands: () => '/brands',
  brand: (brandId) => `/brands/${brandSlug(brandId)}`,
  product: (p, brand) => `/product/${productSlug(p, brand)}`,
  about: () => '/about',
  contact: () => '/contact',
};

export const abs = (path) => `${SITE_URL}${path === '/' ? '' : path}` || SITE_URL;
export const absUrl = (u) => (!u ? null : /^https?:\/\//i.test(u) ? u : `${SITE_URL}${u.startsWith('/') ? '' : '/'}${u}`);

/** Balises canonical + hreflang pour un chemin sans préfixe de langue. */
export function alternates(path, lang) {
  return {
    canonical: abs(localize(path, lang)),
    languages: {
      fr: abs(localize(path, 'fr')),
      ar: abs(localize(path, 'ar')),
      en: abs(localize(path, 'en')),
      'x-default': abs(localize(path, 'fr')),
    },
  };
}

// ── Textes courts ───────────────────────────────────────────────────────────
const cut = (s, n) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  if (t.length <= n) return t;
  const c = t.slice(0, n - 1);
  return `${c.slice(0, Math.max(c.lastIndexOf(' '), n * 0.6)).replace(/[\s,;:–—-]+$/, '')}…`;
};
export const truncate = cut;

/** Désignation sans la marque ni la référence (elles sont déjà en tête du titre). */
export function productLabel(p, brand) {
  const code = cleanCode(p.code);
  let n = String(p.name || '').replace(/\s+/g, ' ').trim();
  if (code) n = n.replace(new RegExp(code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), ' ');
  for (const b of [brand?.short, brand?.name].filter(Boolean)) {
    n = n.replace(new RegExp(`\\b${b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'ig'), ' ');
  }
  return n.replace(/\s+/g, ' ').replace(/^[\s,–—:-]+|[\s,–—:-]+$/g, '').trim();
}

const CTA = {
  fr: 'Devis sous 24 h, stock permanent, installation et SAV.',
  ar: 'عرض سعر خلال 24 ساعة، مخزون دائم، تركيب وخدمة ما بعد البيع.',
  en: 'Quote within 24 h, permanent stock, installation and after-sales support.',
};
const CTA_CN = {
  fr: 'Devis rapide, livraison et installation partout en Algérie.',
  ar: 'عرض سعر سريع، توصيل وتركيب في كامل الجزائر.',
  en: 'Fast quote, delivery and installation across Algeria.',
};
export const cta = (lang) => (IS_WBP ? CTA : CTA_CN)[lang] || CTA.fr;
export const siteSuffix = (lang) => BRAND.suffix[lang] || BRAND.suffix.fr;

/** <title> d'une fiche produit, sans le suffixe de site (ajouté par le gabarit). */
export function productTitle(p, brand, cat, lang) {
  const code = shownCode(p);
  const raw = cleanCode(p.code);
  const extra = !code && raw ? tokens(raw).filter((w) => !new Set(tokens(p.name)).has(w) && w.length > 3).join(' ').toUpperCase() : '';
  const label = [extra, productLabel({ ...p, code }, brand)].filter(Boolean).join(' ');
  const head = [brandPrefix(brand, code || label), code].filter(Boolean).join(' ');
  const typeAr = p.tag?.ar || cat?.ar || '';
  // Arabe : marque + référence (ou désignation) puis le type de produit en arabe.
  const tail = lang === 'ar' ? (code ? typeAr || label : [typeAr, label].filter(Boolean).join(' — ')) : (lang === 'en' ? (p.tag?.en && !label ? p.tag.en : label) : label);
  // ~70 caractères suffixe compris : Google affiche ce qui tient, la marque et
  // la référence (le plus recherché) sont toujours en tête.
  const room = Math.max(70 - siteSuffix(lang).length - 3, 34);
  const sep = lang === 'ar' && code ? ' — ' : ' ';
  const full = (head ? `${head}${tail ? sep + tail : ''}` : (tail || p.name)).replace(/\s+/g, ' ').trim();
  if (full.length <= room) return full;
  const c = full.slice(0, room);
  return c.slice(0, Math.max(c.lastIndexOf(' '), head.length)).replace(/[\s,;:–—-]+$/, '');
}

export function productDescription(p, brand, cat, lang) {
  const code = shownCode(p);
  const name = String(p.name || '').trim();
  const head = [brandPrefix(brand, code || name), code].filter(Boolean).join(' ');
  const who = BRAND.suffix[lang];
  const where = IS_WBP ? ` (${BRAND.place[lang]})` : '';
  const low = (x) => x.charAt(0).toLowerCase() + x.slice(1);
  const lines = {
    fr: `${head && !name.includes(code) ? `${head} — ` : ''}${name}${cat?.fr ? ` · ${cat.fr}` : ''}. Disponible chez ${who}${where} : ${low(cta('fr'))}`,
    ar: `${head ? `${head} — ` : ''}${name}${cat?.ar ? ` · ${cat.ar}` : ''}. متوفر لدى ${who}${where}: ${cta('ar')}`,
    en: `${head && !name.includes(code) ? `${head} — ` : ''}${name}${cat?.en ? ` · ${cat.en}` : ''}. Available from ${who}${where}: ${low(cta('en'))}`,
  };
  return cut(lines[lang] || lines.fr, 165);
}

/**
 * Paragraphe de présentation propre à chaque produit, dans la langue de la
 * page. Construit uniquement à partir des champs réels de la fiche (marque,
 * référence, catégorie, caractéristiques) — rien n'est inventé.
 */
export function productAbout(p, brand, cat, lang) {
  const code = shownCode(p);
  const b = brand?.name || '';
  // Les caractéristiques sont affichées juste en dessous (encarts + tableau) :
  // on ne les répète pas dans ce paragraphe.
  if (lang === 'ar') {
    return [
      `${p.name}${code ? ` (المرجع ${code})` : ''}${b ? ` من ${b}` : ''}${cat?.ar ? `، ضمن فئة ${cat.ar}` : ''}.`,
      IS_WBP
        ? 'تقدّم World Business Plus، الهيئة المعتمدة من الدولة والكائنة بالقبة (الجزائر العاصمة)، هذا المنتج مع استشارة مهندسينا لاختيار الحل المناسب وإعداده، ثم التوصيل والتركيب وخدمة ما بعد البيع.'
        : 'تقدّم Central Network هذا المنتج مع الاستشارة التقنية والتوصيل والتركيب في كامل الجزائر.',
      'السعر حسب الطلب: أرسل طلب عرض السعر وسنرد عليك خلال 24 ساعة عمل.',
    ].join(' ');
  }
  if (lang === 'en') {
    return [
      `${p.name}${code ? ` (ref. ${code})` : ''}${b ? ` by ${b}` : ''}${cat?.en ? `, part of our ${cat.en} range` : ''}.`,
      IS_WBP
        ? 'World Business Plus, a state-approved company based in Kouba (Algiers), supplies this product with advice from our engineers on choice and configuration, plus delivery, installation and after-sales support.'
        : 'Central Network supplies this product with technical advice, delivery and installation across Algeria.',
      'Price on request: send a quote request and we reply within 24 business hours.',
    ].filter(Boolean).join(' ');
  }
  return [
    `${p.name}${code ? ` (réf. ${code})` : ''}${b ? ` de la marque ${b}` : ''}${cat?.fr ? `, dans notre gamme ${cat.fr}` : ''}.`,
    IS_WBP
      ? "World Business Plus, organisme agréé par l'État basé à Kouba (Alger), fournit ce produit avec le conseil de nos ingénieurs pour le choix et la configuration, puis la livraison, l'installation et le service après-vente."
      : 'Central Network fournit ce produit avec le conseil technique, la livraison et l’installation partout en Algérie.',
    'Prix sur devis : envoyez votre demande, nous répondons sous 24 h ouvrées.',
  ].filter(Boolean).join(' ');
}

/** Texte alternatif d'une photo produit, dans la langue de la page. */
export function imageAlt(p, brand, cat, lang, n = 0) {
  const code = shownCode(p);
  const base = [p.name, code && !String(p.name).includes(code) ? code : '', brand?.short && !String(p.name).toLowerCase().includes(String(brand.short).toLowerCase()) ? brand.short : '']
    .filter(Boolean).join(' ');
  const type = cat?.[lang] || cat?.fr || '';
  const view = { fr: 'vue', ar: 'صورة', en: 'view' }[lang] || 'vue';
  return `${base}${type ? ` — ${type}` : ''}${n > 0 ? ` (${view} ${n + 1})` : ''}`;
}

// ── Données structurées (schema.org, JSON-LD) ───────────────────────────────
export function orgJsonLd(settings = {}, lang = 'fr') {
  const c = settings.contact || {};
  const phones = (c.phones || []).filter(Boolean);
  const intl = (n) => {
    const d = String(n).replace(/\D/g, '');
    if (d.startsWith('213')) return `+${d}`;
    if (d.startsWith('0')) return `+213${d.slice(1)}`;
    return d ? `+${d}` : '';
  };
  const node = {
    '@context': 'https://schema.org',
    '@type': IS_WBP ? ['LocalBusiness', 'Organization'] : 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: BRAND.name,
    legalName: BRAND.legal,
    url: SITE_URL,
    logo: absUrl(BRAND.logo),
    image: absUrl(BRAND.logo),
    email: c.email || undefined,
    telephone: phones[0] ? intl(phones[0]) : undefined,
    areaServed: { '@type': 'Country', name: 'Algeria' },
    knowsLanguage: ['fr', 'ar', 'en'],
    sameAs: BRAND.sameAs?.length ? BRAND.sameAs : undefined,
  };
  if (IS_WBP) {
    Object.assign(node, {
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Cité DNC G8, Bt D, N°07, Garidi 1',
        addressLocality: 'Kouba',
        addressRegion: 'Alger',
        postalCode: '16006',
        addressCountry: 'DZ',
      },
      openingHoursSpecification: [{
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
        opens: '08:30', closes: '17:00',
      }],
      contactPoint: phones.map((n) => ({
        '@type': 'ContactPoint', telephone: intl(n), contactType: 'sales',
        areaServed: 'DZ', availableLanguage: ['French', 'Arabic', 'English'],
      })),
      description: {
        fr: "Distributeur et installateur d'équipements de sécurité, agréé par l'État : vidéosurveillance, alarme, contrôle d'accès, interphonie, affichage, réseau.",
        ar: 'موزّع ومركّب لمعدات الأمن معتمد من الدولة: المراقبة بالفيديو، الإنذار، التحكم في الوصول، الاتصال الداخلي، العرض والشبكات.',
        en: 'State-approved distributor and installer of security equipment: CCTV, alarms, access control, intercom, displays and networking.',
      }[lang],
    });
  }
  return JSON.parse(JSON.stringify(node));
}

export function websiteJsonLd(lang) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    url: abs(localize('/', lang)),
    name: BRAND.name,
    inLanguage: lang,
    publisher: { '@id': `${SITE_URL}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${abs(localize('/catalog', lang))}?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function breadcrumbJsonLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem', position: i + 1, name: it.name, item: abs(it.path),
    })),
  };
}

/**
 * Product — sans `offers` : les prix sont sur devis et Google interdit d'en
 * inventer. Les avis ne sont ajoutés que s'il existe de vrais avis approuvés.
 */
export function productJsonLd(p, brand, cat, lang, reviews = []) {
  const code = cleanCode(p.code);
  const images = (p.images?.length ? p.images : [p.image_url]).filter(Boolean).map(absUrl);
  const node = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${abs(localize(paths.product(p, brand), lang))}#product`,
    name: p.name,
    url: abs(localize(paths.product(p, brand), lang)),
    sku: code || p.id,
    mpn: code || undefined,
    brand: brand ? { '@type': 'Brand', name: brand.name } : undefined,
    category: cat?.[lang] || cat?.fr || undefined,
    image: images.length ? images : undefined,
    description: productAbout(p, brand, cat, lang),
    inLanguage: lang,
  };
  const real = reviews.filter((r) => r && Number(r.rating) > 0);
  if (real.length) {
    const avg = real.reduce((a, r) => a + Number(r.rating), 0) / real.length;
    node.aggregateRating = { '@type': 'AggregateRating', ratingValue: Number(avg.toFixed(1)), reviewCount: real.length, bestRating: 5, worstRating: 1 };
    node.review = real.slice(0, 5).map((r) => ({
      '@type': 'Review',
      author: { '@type': 'Person', name: r.author || 'Client' },
      datePublished: r.date || undefined,
      name: r.title || undefined,
      reviewBody: r.body || undefined,
      reviewRating: { '@type': 'Rating', ratingValue: Number(r.rating), bestRating: 5, worstRating: 1 },
    }));
  }
  return JSON.parse(JSON.stringify(node));
}

/** Sérialisation sûre pour <script type="application/ld+json"> (pas de </script> injectable). */
export const ldJson = (obj) => JSON.stringify(obj).replace(/</g, '\\u003c');
