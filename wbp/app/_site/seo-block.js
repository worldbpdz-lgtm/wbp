// Bloc de texte SEO affiché sous la grille des pages catégorie et marque.
// Composant serveur : le texte est dans le HTML dès le premier octet.
import Link from 'next/link';

const L = {
  fr: { brands: 'Marques de cette gamme', cats: 'Autres gammes', quote: 'Demander un devis', why: 'Ce que nous proposons' },
  ar: { brands: 'العلامات في هذه الفئة', cats: 'فئات أخرى', quote: 'طلب عرض سعر', why: 'ما نقدّمه' },
  en: { brands: 'Brands in this range', cats: 'Other ranges', quote: 'Request a quote', why: 'What we offer' },
};

export default function SeoBlock({ lang = 'fr', title, paragraphs = [], list = [], brandLinks = [], catLinks = [], contactHref }) {
  const l = L[lang] || L.fr;
  if (!title && !paragraphs.length && !brandLinks.length && !catLinks.length) return null;
  return (
    <section className="seo-block" aria-labelledby="seo-block-title">
      <div className="wrap seo-block-inner">
        <div className="seo-block-text">
          {title && <h2 id="seo-block-title">{title}</h2>}
          {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
          {contactHref && <Link className="seo-block-cta" href={contactHref}>{l.quote} →</Link>}
        </div>
        <aside className="seo-block-side">
          {list.length > 0 && (
            <>
              <h3>{l.why}</h3>
              <ul className="seo-block-list">{list.map((x, i) => <li key={i}>{x}</li>)}</ul>
            </>
          )}
          {brandLinks.length > 0 && (
            <>
              <h3>{l.brands}</h3>
              <div className="seo-block-links">{brandLinks.map((b) => <Link key={b.href} href={b.href}>{b.label}</Link>)}</div>
            </>
          )}
          {catLinks.length > 0 && (
            <>
              <h3>{l.cats}</h3>
              <div className="seo-block-links">{catLinks.map((c) => <Link key={c.href} href={c.href}>{c.label}</Link>)}</div>
            </>
          )}
        </aside>
      </div>
    </section>
  );
}
