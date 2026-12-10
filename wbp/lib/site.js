// Which website this app is. Both sites share ONE database:
// the catalog (brands / categories / products) is common — editing it from
// either admin updates both websites — while quotes, messages, reviews,
// newsletter, analytics, settings and clients are filtered by this value.
//   'wbp' = World Business Plus   ·   'cn' = Central Network
export const SITE = process.env.NEXT_PUBLIC_SITE_ID || 'wbp';

// ── Google (identifiants publics, visibles dans le code HTML de toute façon) ─
// Mesure Google Analytics 4 : un flux par site. Laisser vide désactive le suivi.
const GA = { wbp: 'G-FEXCFGW0KG', cn: '' };
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID || GA[SITE] || '';

// Jeton « balise HTML » de Google Search Console (contenu de l'attribut
// content="…" proposé par Search Console). Vide = pas de balise.
const GSC = { wbp: '2dvZ3vbdQl702R4hh5Ts7hsmm8OUjLBtHe8Y22O7q7Q', cn: '' };
export const GSC_VERIFICATION = process.env.NEXT_PUBLIC_GSC_VERIFICATION || GSC[SITE] || '';
