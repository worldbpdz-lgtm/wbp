// Page 404 du site public. Composant serveur : la langue n'est pas connue ici
// (Next ne transmet pas les paramètres de route aux pages 404), on affiche donc
// les trois langues, avec des liens vers l'accueil et le catalogue de chacune.
import Link from 'next/link';

const TXT = [
  { lang: 'fr', dir: 'ltr', t: 'Page introuvable', s: 'Cette adresse n’existe pas ou plus. Le produit a peut-être changé de nom : retrouvez-le dans le catalogue.', cat: 'Voir le catalogue', home: 'Accueil', base: '' },
  { lang: 'ar', dir: 'rtl', t: 'الصفحة غير موجودة', s: 'هذا الرابط غير موجود أو لم يعد متاحاً. ربما تغيّر اسم المنتج: ابحث عنه في الكتالوج.', cat: 'تصفّح الكتالوج', home: 'الرئيسية', base: '/ar' },
  { lang: 'en', dir: 'ltr', t: 'Page not found', s: 'This address does not exist any more. The product may have been renamed — find it in the catalogue.', cat: 'Browse the catalogue', home: 'Home', base: '/en' },
];

export default function NotFound() {
  const [main, ...others] = TXT;
  return (
    <main className="page-404">
      <div className="wrap page-404-inner">
        <span className="page-404-code" aria-hidden="true">404</span>
        <h1>{main.t}</h1>
        <p>{main.s}</p>
        <div className="page-404-actions">
          <Link className="btn btn-primary btn-md" href="/catalog"><span>{main.cat}</span></Link>
          <Link className="btn btn-outline btn-md" href="/"><span>{main.home}</span></Link>
        </div>
        <div className="page-404-alt">
          {others.map((o) => (
            <p key={o.lang} lang={o.lang} dir={o.dir}>
              <b>{o.t}</b> — <Link href={`${o.base}/catalog`}>{o.cat}</Link> · <Link href={o.base}>{o.home}</Link>
            </p>
          ))}
        </div>
      </div>
    </main>
  );
}
