'use client';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { AppCtx } from '@/components/ctx';
import { make } from '@/lib/i18n';
import { localize, splitLang, paths, catIdFromSlug, brandIdFromSlug, productIdFromParam } from '@/lib/seo';
import { WHATSAPP } from '@/lib/config';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import BottomNav from '@/components/BottomNav';
import NewsletterPopup from '@/components/NewsletterPopup';
import AiChat from '@/components/AiChat';

function lsGet(k, fb) { try { const v = localStorage.getItem(k); return v == null ? fb : JSON.parse(v); } catch { return fb; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } }

function buildWbp(catalog) {
  const { brands, categories, products, clients } = catalog;
  // Vitrine (/admin/showcase) : PRIORITÉ dans le catalogue — les produits
  // choisis remontent en tête de la page Produits. rank 0 = tout devant.
  const picks = Array.isArray(catalog.picks) ? catalog.picks : [];
  const rank = new Map(picks.map((id, i) => [id, i]));
  // Meilleures ventes (/admin/best-sellers) : contenu du carrousel de
  // l'accueil. Liste indépendante de la vitrine et des nouveautés.
  const bestSellerIds = Array.isArray(catalog.bestSellers) ? catalog.bestSellers : [];
  // Nouveautés (/admin/arrivals) : liste distincte des deux précédentes, un
  // produit peut donc figurer dans les trois.
  const arrivals = Array.isArray(catalog.arrivals) ? catalog.arrivals : [];
  return {
    brands, categories, products, clients, WHATSAPP,
    picks, bestSellerIds, arrivals,
    /** Rang dans la vitrine (Infinity si le produit n'y est pas). */
    pickRank: (id) => (rank.has(id) ? rank.get(id) : Infinity),
    /**
     * Comparateur prêt à l'emploi : vitrine d'abord, dans l'ordre défini.
     * Deux produits hors vitrine sont à égalité (0) — surtout ne pas renvoyer
     * Infinity - Infinity, qui vaut NaN et casserait Array.sort().
     */
    byPick: (a, b) => {
      const ra = rank.has(a.id) ? rank.get(a.id) : -1;
      const rb = rank.has(b.id) ? rank.get(b.id) : -1;
      if (ra === rb) return 0;          // tous deux hors vitrine, ou même rang
      if (ra === -1) return 1;          // a hors vitrine → après b
      if (rb === -1) return -1;         // b hors vitrine → après a
      return ra - rb;
    },
    /**
     * Meilleures ventes, dans l'ordre choisi dans /admin/best-sellers.
     * Repli en cascade si la liste est vide : produits marqués
     * « Best-seller » dans leur fiche, puis la vitrine (comportement
     * historique), puis le catalogue — la section n'est jamais vide.
     */
    bestSellers: (limit = 8) => {
      const chosen = bestSellerIds.map((id) => products.find((p) => p.id === id)).filter(Boolean);
      if (chosen.length) return chosen.slice(0, limit);
      const badged = products.filter((p) => p.badge === 'bestseller');
      if (badged.length) return badged.slice(0, limit);
      const fromPicks = picks.map((id) => products.find((p) => p.id === id)).filter(Boolean);
      return (fromPicks.length ? fromPicks : products).slice(0, limit);
    },
    /**
     * Nouveaux arrivages, dans l'ordre choisi dans /admin/arrivals.
     * Repli si la liste est vide : les produits marqués « Nouveau » dans la
     * fiche produit, puis les derniers du catalogue — la section n'est
     * jamais vide sur la page d'accueil.
     */
    newArrivals: (limit = 8) => {
      const chosen = arrivals.map((id) => products.find((p) => p.id === id)).filter(Boolean);
      if (chosen.length) return chosen.slice(0, limit);
      const fresh = products.filter((p) => p.badge === 'new');
      return (fresh.length ? fresh : [...products].reverse()).slice(0, limit);
    },
    brandById: (id) => brands.find((b) => b.id === id),
    categoryById: (id) => categories.find((c) => c.id === id),
    productById: (id) => products.find((p) => p.id === id),
  };
}

export default function AppProvider({ catalog, settings = {}, ai = null, lang = 'fr', children }) {
  const router = useRouter();
  const pathname = usePathname();
  // Paramètres d'URL (?q=, ?sort=…) lus par <SearchSync> sous sa propre
  // frontière Suspense : useSearchParams() au niveau du fournisseur faisait
  // basculer TOUT le site en rendu navigateur sur les pages 404, et une
  // frontière Suspense autour du site empêchait les vraies redirections 308 et
  // les vrais statuts 404. Les pages indexables n'utilisent que le chemin.
  const [qs, setQs] = useState('');
  const searchParams = useMemo(() => new URLSearchParams(qs), [qs]);

  const wbp = useMemo(() => { const w = buildWbp(catalog); if (settings.whatsapp) w.WHATSAPP = settings.whatsapp; return w; }, [catalog, settings.whatsapp]);
  // La langue vient de l'URL (/ar/…, /en/…, français à la racine) : chaque
  // langue a sa propre adresse indexable. Changer de langue = changer d'URL.
  const [theme, setTheme] = useState('light');
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  // hydrate persisted prefs after mount (avoids SSR mismatch)
  useEffect(() => {
    setTheme(lsGet('wbp_theme', 'light'));
    setCart(lsGet('wbp_cart', []));
    setHydrated(true);
  }, []);
  // Un visiteur qui avait choisi une autre langue (ancien réglage local)
  // retrouve sa langue à son arrivée sur le site — une seule fois par session,
  // et jamais pendant la navigation interne. Les robots n'ont pas ce réglage.
  useEffect(() => {
    try {
      const pref = lsGet('wbp_lang', null);
      if (!pref || pref === lang || !['fr', 'ar', 'en'].includes(pref)) return;
      if (sessionStorage.getItem('wbp_lang_auto')) return;
      sessionStorage.setItem('wbp_lang_auto', '1');
      const ref = document.referrer ? new URL(document.referrer).origin : '';
      if (ref === window.location.origin) return;
      const { path } = splitLang(window.location.pathname);
      window.location.replace(localize(path, pref) + window.location.search);
    } catch { /* ignore */ }
  }, [lang]);
  useEffect(() => { if (hydrated) lsSet('wbp_theme', theme); }, [theme, hydrated]);
  useEffect(() => { if (hydrated) lsSet('wbp_cart', cart); }, [cart, hydrated]);

  const t = useMemo(() => make(lang), [lang]);

  // apply document attributes + Arabic fonts
  useEffect(() => {
    const r = document.documentElement;
    r.setAttribute('data-theme', theme);
    r.setAttribute('dir', t.dir);
    r.setAttribute('lang', lang);
    if (lang === 'ar') {
      r.style.setProperty('--font-display', "'Cairo'");
      r.style.setProperty('--font-body', "'Tajawal'");
    } else {
      r.style.removeProperty('--font-display');
      r.style.removeProperty('--font-body');
    }
  }, [theme, lang, t.dir]);

  // derive a route object compatible with the original components
  const route = useMemo(() => {
    const { path } = splitLang(pathname || '/');
    let view = 'home';
    const params = {};
    searchParams.forEach((v, k) => { params[k] = v; });
    const seg = path.split('/').filter(Boolean);
    if (seg[0] === 'catalog') {
      view = 'catalog';
      if (seg[1]) { const c = catIdFromSlug(decodeURIComponent(seg[1]), wbp.categories); if (c) params.cat = c; }
    } else if (seg[0] === 'brands') {
      if (seg[1]) {
        view = 'catalog';
        const b = brandIdFromSlug(decodeURIComponent(seg[1]), wbp.brands);
        if (b) { params.brand = b; params.brandPage = '1'; }
      } else view = 'brands';
    } else if (seg[0] === 'product') {
      view = 'product';
      if (seg[1]) params.id = productIdFromParam(seg[1], wbp.products) || decodeURIComponent(seg[1]);
    } else if (seg[0] === 'about') view = 'about';
    else if (seg[0] === 'contact') view = 'contact';
    return { view, params };
  }, [pathname, searchParams, wbp]);

  useEffect(() => { document.documentElement.setAttribute('data-route', route.view); }, [route.view]);

  /** URL (localisée) d'une vue : utilisée par les liens <a href> ET par nav(). */
  const href = useCallback((view, params = {}) => {
    let url = '/';
    if (view === 'home') url = '/';
    else if (view === 'catalog') {
      const keys = ['cat', 'sub', 'brand', 'q', 'sort'].filter((k) => params[k] && params[k] !== 'all');
      const qs = new URLSearchParams();
      if (keys.length && keys.every((k) => k === 'cat' || k === 'sub') && params.cat) {
        // Catégorie seule → page catégorie dédiée (/catalog/videosurveillance).
        if (params.sub) qs.set('sub', params.sub);
        url = paths.category(params.cat) + (qs.toString() ? `?${qs}` : '');
      } else if (keys.length === 1 && keys[0] === 'brand') {
        url = paths.brand(params.brand);
      } else {
        keys.forEach((k) => qs.set(k, params[k]));
        url = '/catalog' + (qs.toString() ? `?${qs}` : '');
      }
    } else if (view === 'product') {
      const p = wbp.productById(params.id);
      url = p ? paths.product(p, wbp.brandById(p.brand)) : '/product/' + encodeURIComponent(params.id);
    } else url = '/' + view;
    return localize(url, lang);
  }, [lang, wbp]);

  const nav = useCallback((view, params = {}) => {
    setCartOpen(false);
    router.push(href(view, params));
  }, [router, href]);

  /** Même page dans une autre langue (rechargement complet : <html lang dir> change). */
  const setLang = useCallback((l) => {
    if (!l || l === lang) return;
    const { path } = splitLang(window.location.pathname);
    lsSet('wbp_lang', l);
    window.location.assign(localize(path, l) + window.location.search);
  }, [lang]);

  const addToCart = useCallback((product, qty = 1) => {
    setCart((c) => {
      const ex = c.find((i) => i.id === product.id);
      if (ex) return c.map((i) => i.id === product.id ? { ...i, qty: i.qty + qty } : i);
      return [...c, { id: product.id, name: product.name, code: product.code, cat: product.cat, brand: product.brand, image_url: product.image_url, images: product.images, qty }];
    });
  }, []);
  const removeFromCart = useCallback((id) => setCart((c) => c.filter((i) => i.id !== id)), []);
  const setQty = useCallback((id, q) => setCart((c) => q <= 0 ? c.filter((i) => i.id !== id) : c.map((i) => i.id === id ? { ...i, qty: q } : i)), []);
  // Vidé après l'envoi d'une demande de devis ou d'une commande.
  const clearCart = useCallback(() => setCart([]), []);
  const cartCount = cart.reduce((a, c) => a + c.qty, 0);

  const ctx = {
    t, lang, setLang, theme, setTheme, dir: t.dir, wbp,
    cart, addToCart, removeFromCart, setQty, clearCart, cartCount, cartOpen, setCartOpen,
    route, nav, href, settings,
  };

  return (
    <AppCtx.Provider value={ctx}>
      <Suspense fallback={null}><SearchSync onChange={setQs} /></Suspense>
      <Header />
      <div className="page-shell">{children}</div>
      <Footer />
      <CartDrawer />
      <BottomNav />
      <NewsletterPopup />
      {ai && <AiChat config={ai} />}
    </AppCtx.Provider>
  );
}

/** Relaie les paramètres d'URL au fournisseur (voir le commentaire de qs). */
function SearchSync({ onChange }) {
  const sp = useSearchParams();
  const v = sp.toString();
  useEffect(() => { onChange(v); }, [v, onChange]);
  return null;
}
