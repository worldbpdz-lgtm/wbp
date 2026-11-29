'use client';
import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { Icon } from '@/components/primitives';
import { SOCIALS, telHref, openState, socialLabel } from '@/lib/links';
import { trackEvent } from '@/app/actions';
import { SocialGlyph } from '@/components/qr/glyphs';

// ============================================================================
// Page ouverte par le QR code WBP (wbp-dz.com/qr).
// ----------------------------------------------------------------------------
// 1. Écran d'ouverture : la même animation que l'application WBP (fond orange,
//    ondes, logo qui apparaît, « WELCOME » + lettres une à une, trait blanc).
//    Elle est 100 % CSS : elle joue même avant que le JavaScript soit chargé,
//    et la page reste lisible si le JavaScript ne se charge jamais.
// 2. Les liens : WhatsApp, appel, site, catalogue, devis, e-mail, itinéraire,
//    réseaux sociaux, liens personnalisés, fiche contact (vCard), partage.
//
// Tout est réglable dans /admin/settings → « Page QR ». Un réseau social laissé
// vide n'apparaît pas.
// ============================================================================

const T = {
  fr: {
    dir: 'ltr', kicker: 'Sécurité · Réseaux · Affichage', dahua: 'Dahua Algérie', agreed: "Agréé par l'État",
    open: 'Ouvert', closed: 'Fermé', closes: 'ferme à', opens: 'ouvre', today: "aujourd'hui", tomorrow: 'demain',
    whatsapp: 'Écrire sur WhatsApp', whatsapp_s: 'Réponse rapide de notre équipe',
    call: 'Appeler', website: 'Site web', catalog: 'Catalogue', quote: 'Demander un devis', email: 'E-mail', maps: 'Itinéraire',
    follow: 'Suivez-nous', more: 'Liens utiles', vcard: 'Enregistrer le contact', share: 'Partager', copied: 'Lien copié ✓',
    brands: 'Nos marques', hours: 'Horaires', call_t: 'Choisissez un numéro', close: 'Fermer', fax: 'Tél / Fax',
    days: ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'], rights: 'Tous droits réservés.',
  },
  en: {
    dir: 'ltr', kicker: 'Security · Networks · Displays', dahua: 'Dahua Algeria', agreed: 'State-approved',
    open: 'Open', closed: 'Closed', closes: 'closes at', opens: 'opens', today: 'today', tomorrow: 'tomorrow',
    whatsapp: 'Chat on WhatsApp', whatsapp_s: 'Fast reply from our team',
    call: 'Call', website: 'Website', catalog: 'Catalogue', quote: 'Request a quote', email: 'E-mail', maps: 'Directions',
    follow: 'Follow us', more: 'Useful links', vcard: 'Save contact', share: 'Share', copied: 'Link copied ✓',
    brands: 'Our brands', hours: 'Opening hours', call_t: 'Choose a number', close: 'Close', fax: 'Tel / Fax',
    days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], rights: 'All rights reserved.',
  },
  ar: {
    dir: 'rtl', kicker: 'الأمن · الشبكات · العرض', dahua: 'Dahua الجزائر', agreed: 'معتمد من الدولة',
    open: 'مفتوح', closed: 'مغلق', closes: 'يغلق على', opens: 'يفتح', today: 'اليوم', tomorrow: 'غدا',
    whatsapp: 'راسلنا على واتساب', whatsapp_s: 'رد سريع من فريقنا',
    call: 'اتصل', website: 'الموقع', catalog: 'الكتالوج', quote: 'طلب عرض سعر', email: 'البريد', maps: 'الاتجاهات',
    follow: 'تابعونا', more: 'روابط مفيدة', vcard: 'حفظ جهة الاتصال', share: 'مشاركة', copied: 'تم نسخ الرابط ✓',
    brands: 'علاماتنا', hours: 'أوقات العمل', call_t: 'اختر رقما', close: 'إغلاق', fax: 'هاتف / فاكس',
    days: ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'], rights: 'جميع الحقوق محفوظة.',
  },
};

const WELCOME = 'Welcome';
const MARK = 'WBP';

function sid() {
  try {
    let id = localStorage.getItem('wbp_sid');
    if (!id) { id = crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random(); localStorage.setItem('wbp_sid', id); }
    return id;
  } catch { return null; }
}
const track = (what) => { try { trackEvent({ type: 'qr_click', path: `/qr#${what}`, sessionId: sid() }).catch(() => {}); } catch { /* hors ligne */ } };

// Prochaine ouverture : « ouvre demain 08:30 » / « ouvre dim. 08:30 ».
function nextOpening(hours, t) {
  try {
    const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Algiers', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
    const parts = fmt.formatToParts(new Date());
    const g = (k) => parts.find((p) => p.type === k)?.value;
    const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(g('weekday'));
    const mins = parseInt(g('hour'), 10) % 24 * 60 + parseInt(g('minute'), 10);
    const [oh, om] = hours.open.split(':').map(Number);
    for (let i = 0; i < 8; i++) {
      const d = (day + i) % 7;
      if (!hours.days.includes(d)) continue;
      if (i === 0 && mins >= oh * 60 + om) continue;
      const when = i === 0 ? t.today : i === 1 ? t.tomorrow : t.days[d];
      return `${t.opens} ${when} ${hours.open}`;
    }
  } catch { /* ignore */ }
  return '';
}

function hoursLabel(hours, t) {
  const d = [...hours.days].sort();
  if (!d.length) return '';
  // Jours consécutifs → « dim. – jeu. »
  const consecutive = d.every((x, i) => i === 0 || x === d[i - 1] + 1);
  const days = consecutive && d.length > 2 ? `${t.days[d[0]]} – ${t.days[d[d.length - 1]]}` : d.map((x) => t.days[x]).join(', ');
  return `${days} · ${hours.open} – ${hours.close}`;
}

export default function LinksPage({ links, contact, whatsapp, brands = [] }) {
  const [lang, setLang] = useState('fr');
  const [skip, setSkip] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [toast, setToast] = useState('');
  const [isOpen, setIsOpen] = useState(null);
  const t = T[lang];

  // Langue : choix déjà fait sur le site, sinon celle du téléphone.
  useEffect(() => {
    let l = null;
    try { l = JSON.parse(localStorage.getItem('wbp_lang') || 'null'); } catch { /* ignore */ }
    if (!['fr', 'en', 'ar'].includes(l)) {
      const nav = (navigator.language || 'fr').toLowerCase();
      l = nav.startsWith('ar') ? 'ar' : nav.startsWith('en') ? 'en' : 'fr';
    }
    setLang(l);
    // L'animation d'ouverture ne rejoue pas si on revient sur la page dans la
    // même session (retour depuis WhatsApp, Instagram…).
    try { if (sessionStorage.getItem('wbp_qr_intro')) setSkip(true); else sessionStorage.setItem('wbp_qr_intro', '1'); } catch { /* ignore */ }
    trackEvent({ type: 'page_view', path: '/qr', sessionId: sid() }).catch(() => {});
  }, []);

  useEffect(() => {
    const r = document.documentElement;
    r.setAttribute('dir', t.dir); r.setAttribute('lang', lang);
    try { localStorage.setItem('wbp_lang', JSON.stringify(lang)); } catch { /* ignore */ }
  }, [lang, t.dir]);

  useEffect(() => {
    const tick = () => setIsOpen(openState(links.hours));
    tick(); const id = setInterval(tick, 60_000); return () => clearInterval(id);
  }, [links.hours]);

  useEffect(() => {
    if (!sheet) return;
    const onKey = (e) => { if (e.key === 'Escape') setSheet(false); };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, [sheet]);

  const flash = useCallback((m) => { setToast(m); setTimeout(() => setToast(''), 2200); }, []);

  const B = links.buttons;
  const phones = (contact.phones || []).filter(Boolean);
  const faxNum = String(contact.fax || '').replace(/^[^\d+]*/, '');
  const waHref = `https://wa.me/${String(whatsapp || '').replace(/\D/g, '')}?text=${encodeURIComponent(links.wa_message[lang] || links.wa_message.fr)}`;
  const address = contact.address?.[lang] || contact.address?.fr || '';
  const mapsHref = links.maps_url || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('World Business Plus, ' + (contact.address?.fr || 'Kouba, Alger'))}`;
  const socials = SOCIALS.filter((s) => links.socials[s.id]);
  const announce = links.announce[lang] || links.announce.fr;
  const extra = links.extra.map((x) => ({ ...x, text: x.label[lang] || x.label.fr || x.label.en || x.label.ar }));

  const tiles = useMemo(() => [
    B.call && phones.length ? { id: 'call', icon: 'phone', label: t.call, onClick: () => { track('call'); if (phones.length === 1 && !faxNum) location.href = telHref(phones[0]); else setSheet(true); } } : null,
    B.website ? { id: 'website', icon: 'globe', label: t.website, href: '/' } : null,
    B.catalog ? { id: 'catalog', icon: 'grid', label: t.catalog, href: '/catalog' } : null,
    B.quote ? { id: 'quote', icon: 'receipt', label: t.quote, href: '/contact' } : null,
    B.email && contact.email ? { id: 'email', icon: 'mail', label: t.email, href: `mailto:${contact.email}` } : null,
    B.maps ? { id: 'maps', icon: 'pin', label: t.maps, href: mapsHref, ext: true } : null,
  ].filter(Boolean), [B, phones, faxNum, t, contact.email, mapsHref]);

  const share = async () => {
    track('share');
    const url = location.origin + '/qr';
    try {
      if (navigator.share) { await navigator.share({ title: 'World Business Plus', text: t.kicker, url }); return; }
      await navigator.clipboard.writeText(url); flash(t.copied);
    } catch { /* partage annulé */ }
  };

  const status = isOpen == null ? null : isOpen
    ? `${t.open} · ${t.closes} ${links.hours.close}`
    : [t.closed, nextOpening(links.hours, t)].filter(Boolean).join(' · ');

  return (
    <div className={`qr-root${skip ? ' no-intro' : ''}`} dir={t.dir} lang={lang} data-lang={lang}>
      {/* ---------------- Écran d'ouverture (identique à l'application WBP) ---------------- */}
      <div className="qr-splash" aria-hidden="true">
        <span className="rings" />
        <div className="inner">
          <div className="mark">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logos/wbp1.png" alt="" width={72} height={72} />
          </div>
          <div className="hello">{WELCOME}</div>
          <div className="who">
            {MARK.split('').map((c, i) => <span key={i} style={{ animationDelay: `${0.72 + i * 0.062}s` }}>{c}</span>)}
          </div>
          <span className="rule" />
        </div>
        <div className="foot">World Business Plus</div>
      </div>

      {/* ---------------- Page ---------------- */}
      <main className="qr-page">
        <div className="qr-top r" style={{ '--d': 0 }}>
          <div className="qr-lang" role="group" aria-label="Langue / Language / اللغة">
            {[['fr', 'FR'], ['en', 'EN'], ['ar', 'ع']].map(([l, lbl]) => (
              <button key={l} type="button" className={l === lang ? 'on' : ''} aria-pressed={l === lang} onClick={() => setLang(l)}>{lbl}</button>
            ))}
          </div>
          <button type="button" className="qr-share" onClick={share} aria-label={t.share}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
            <span>{t.share}</span>
          </button>
        </div>

        <header className="qr-hero r" style={{ '--d': 1 }}>
          <span className="qr-hero-rings" aria-hidden="true" />
          <div className="qr-logo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logos/wbp1.png" alt="World Business Plus" width={76} height={76} />
          </div>
          <h1>World Business Plus</h1>
          <p className="qr-kicker">{t.kicker}</p>
          <div className="qr-badges">
            <span>{t.dahua}</span>
            <span>{t.agreed}</span>
          </div>
          {status && <p className={`qr-status ${isOpen ? 'is-open' : 'is-closed'}`}><i aria-hidden="true" />{status}</p>}
        </header>

        {announce && <p className="qr-announce r" style={{ '--d': 2 }}>{announce}</p>}

        {B.whatsapp && whatsapp && (
          <a className="qr-wa r" style={{ '--d': 2 }} href={waHref} target="_blank" rel="noopener noreferrer" onClick={() => track('whatsapp')}>
            <span className="ic"><Icon name="whatsapp" size={26} stroke={1.8} /></span>
            <span className="tx"><b>{t.whatsapp}</b><small>{t.whatsapp_s}</small></span>
            <Icon name={t.dir === 'rtl' ? 'chevleft' : 'chevright'} size={20} />
          </a>
        )}

        {tiles.length > 0 && (
          <nav className="qr-grid" aria-label="Contact">
            {tiles.map((x, i) => {
              const inner = (<><span className="ic"><Icon name={x.icon} size={22} /></span><span className="lb">{x.label}</span></>);
              const style = { '--d': 3 + i * 0.5 };
              return x.href
                ? <a key={x.id} className="qr-tile r" style={style} href={x.href} {...(x.ext ? { target: '_blank', rel: 'noopener noreferrer' } : {})} onClick={() => track(x.id)}>{inner}</a>
                : <button key={x.id} type="button" className="qr-tile r" style={style} onClick={x.onClick}>{inner}</button>;
            })}
          </nav>
        )}

        {socials.length > 0 && (
          <section className="qr-sec r" style={{ '--d': 6 }}>
            <h2>{t.follow}</h2>
            <div className="qr-socials">
              {socials.map((s) => (
                <a key={s.id} href={links.socials[s.id]} target="_blank" rel="noopener noreferrer" onClick={() => track(s.id)} style={{ '--c': s.color }} data-net={s.id}>
                  <span className="g"><SocialGlyph id={s.id} /></span>
                  <span className="tx"><b>{s.name}</b><small dir="ltr">{socialLabel(s.id, links.socials[s.id])}</small></span>
                  <Icon name={t.dir === 'rtl' ? 'chevleft' : 'chevright'} size={18} />
                </a>
              ))}
            </div>
          </section>
        )}

        {extra.length > 0 && (
          <section className="qr-sec r" style={{ '--d': 7 }}>
            <h2>{t.more}</h2>
            <div className="qr-list">
              {extra.map((x, i) => (
                <a key={i} href={x.url} target="_blank" rel="noopener noreferrer" onClick={() => track(`extra-${i + 1}`)}>
                  <span className="ic"><Icon name={x.icon} size={20} /></span>
                  <span className="lb">{x.text}</span>
                  <Icon name={t.dir === 'rtl' ? 'chevleft' : 'chevright'} size={18} />
                </a>
              ))}
            </div>
          </section>
        )}

        {B.vcard && (
          <a className="qr-vcard r" style={{ '--d': 8 }} href="/qr/vcard" download="World-Business-Plus.vcf" onClick={() => track('vcard')}>
            <Icon name="user" size={20} /> {t.vcard}
          </a>
        )}

        {brands.length > 0 && <section className="qr-sec r" style={{ '--d': 9 }}>
          <h2>{t.brands}</h2>
          <div className="qr-brands">
            {brands.map((b) => (
              <a key={b.id} href="/brands" onClick={() => track('brand-' + String(b.id).toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 30))} title={b.name}>
                {b.logo
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={b.logo} alt={b.name} loading="lazy" />
                  : <span>{b.name}</span>}
              </a>
            ))}
          </div>
        </section>}

        <footer className="qr-foot r" style={{ '--d': 10 }}>
          {address && <p><Icon name="pin" size={16} /> <span>{address}</span></p>}
          {links.hours.days.length > 0 && <p><Icon name="clock" size={16} /> <span>{t.hours} : <bdi>{hoursLabel(links.hours, t)}</bdi></span></p>}
          <p className="c">© {new Date().getFullYear()} World Business Plus — {t.rights}</p>
        </footer>
      </main>

      {/* ---------------- Choix du numéro ---------------- */}
      {sheet && (
        <div className="qr-sheet" role="dialog" aria-modal="true" aria-label={t.call_t} onClick={() => setSheet(false)}>
          <div className="qr-sheet-card" onClick={(e) => e.stopPropagation()}>
            <div className="qr-sheet-h"><b>{t.call_t}</b><button type="button" onClick={() => setSheet(false)} aria-label={t.close}><Icon name="close" size={20} /></button></div>
            {phones.map((p) => (
              <a key={p} href={telHref(p)} onClick={() => track('call-number')}><Icon name="phone" size={20} /><bdi>{p}</bdi></a>
            ))}
            {faxNum && <a href={telHref(faxNum)} onClick={() => track('call-fixed')}><Icon name="phone" size={20} /><span>{t.fax}</span><bdi>{faxNum}</bdi></a>}
          </div>
        </div>
      )}

      {toast && <div className="qr-toast" role="status">{toast}</div>}
    </div>
  );
}
