// ============================================================================
// sitemap.xml — toutes les pages publiques, dans les trois langues, avec les
// liens hreflang et les photos produit (sitemap d'images intégré, le format
// recommandé par Google pour Google Images).
// ============================================================================
import { getCatalog } from '@/lib/queries';
import { LANGS, localize, paths, abs, absUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

const xmlSafe = (u) => String(u).replace(/&/g, '&amp;');

function entries(path, { priority = 0.5, changeFrequency = 'weekly', images = [], lastModified } = {}) {
  const languages = Object.fromEntries(LANGS.map((l) => [l, abs(localize(path, l))]));
  languages['x-default'] = abs(localize(path, 'fr'));
  return LANGS.map((l) => ({
    url: abs(localize(path, l)),
    lastModified,
    changeFrequency,
    priority,
    alternates: { languages },
    ...(images.length ? { images: images.map(xmlSafe) } : {}),
  }));
}

export default async function sitemap() {
  const { products, categories, brands } = await getCatalog();
  const now = new Date();
  const out = [
    ...entries('/', { priority: 1, changeFrequency: 'daily', lastModified: now }),
    ...entries('/catalog', { priority: 0.9, changeFrequency: 'daily', lastModified: now }),
    ...entries('/brands', { priority: 0.6, changeFrequency: 'monthly' }),
    ...entries('/about', { priority: 0.4, changeFrequency: 'yearly' }),
    ...entries('/contact', { priority: 0.6, changeFrequency: 'yearly' }),
  ];
  for (const c of categories) {
    if (!products.some((p) => p.cat === c.id)) continue;
    out.push(...entries(paths.category(c.id), { priority: 0.8, changeFrequency: 'weekly', images: c.image_url ? [absUrl(c.image_url)] : [] }));
  }
  for (const b of brands) {
    if (!products.some((p) => p.brand === b.id)) continue;
    out.push(...entries(paths.brand(b.id), { priority: 0.7, changeFrequency: 'weekly' }));
  }
  for (const p of products) {
    const brand = brands.find((b) => b.id === p.brand);
    const imgs = (p.images?.length ? p.images : [p.image_url]).filter(Boolean).slice(0, 10).map(absUrl);
    out.push(...entries(paths.product(p, brand), { priority: p.featured || p.badge === 'bestseller' ? 0.8 : 0.6, changeFrequency: 'weekly', images: imgs }));
  }
  return out;
}
