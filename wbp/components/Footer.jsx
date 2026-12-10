'use client';
import React, { useState } from 'react';
import { useApp } from '@/components/ctx';
import { Icon } from '@/components/primitives';
import Go from '@/components/Go';
import { subscribeNewsletter } from '@/app/actions';
import { CONTACT } from '@/lib/config';

// 213560018206 → « +213 560 01 82 06 »
const fmtPhone = (n = '') => { const d = String(n).replace(/\D/g, ''); return d.length === 12 ? `+${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8, 10)} ${d.slice(10)}` : `+${d}`; };

export default function Footer() {
  const { t, lang, wbp, settings, theme } = useApp();
  const [sub, setSub] = useState(false);
  const [already, setAlready] = useState(false);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState('');
  const [email, setEmail] = useState('');
  return (
    <footer className="ftr">
      <div className="ftr-top">
        <div className="ftr-brand">
          <Go to="home" className="logo logo-ftr" aria-label="World Business Plus">
            <img className="logo-img" src={theme === 'light' ? '/logos/wbp1.png' : '/logos/wbp.png'} alt="World Business Plus" width={40} height={40} />
            <span className="logo-txt"><b>World Business</b><i>Plus</i></span>
          </Go>
          <p className="ftr-slogan">{t('foot_tag')}</p>
          <div className="ftr-contact">
            <a href={`https://wa.me/${wbp.WHATSAPP}`} target="_blank" rel="noopener noreferrer" className="ftr-wa"><Icon name="whatsapp" size={16} /> {fmtPhone(wbp.WHATSAPP)}</a>
            <span><Icon name="mail" size={15} /> {settings?.contact?.email || CONTACT.emailDisplay}</span>
            <span><Icon name="pin" size={15} /> Garidi 1, Kouba — Alger</span>
          </div>
        </div>
        <div className="ftr-cols">
          <div className="ftr-col">
            <h2 className="ftr-h">{t('foot_shop')}</h2>
            {wbp.categories.map((c) => (
              <Go key={c.id} to="catalog" params={{ cat: c.id }}>{c[lang] || c.fr}</Go>
            ))}
          </div>
          <div className="ftr-col">
            <h2 className="ftr-h">{t('foot_company')}</h2>
            <Go to="about">{t('nav_about')}</Go>
            <Go to="brands">{t('nav_brands')}</Go>
            <Go to="contact">{t('nav_contact')}</Go>
            <Go to="catalog">{t('nav_catalog')}</Go>
          </div>
          <div className="ftr-col ftr-news">
            <h2 className="ftr-h">{t('foot_newsletter')}</h2>
            <p>{t('foot_news_sub')}</p>
            {sub ? (
              <p className="ftr-news-ok"><Icon name="check" size={15} /> {already ? t('nl_already') : t('foot_check_email')}</p>
            ) : (
              <form className="ftr-form" onSubmit={async (e) => {
                e.preventDefault();
                if (sending) return;
                setSending(true); setErr('');
                try {
                  // L'action renvoie { ok:false, error } — elle ne lève pas d'exception.
                  const r = await subscribeNewsletter(email, lang);
                  if (r?.ok) { setAlready(!!r.already); setSub(true); }
                  else setErr(r?.error && r.error !== 'invalid' ? r.error : t('nl_err'));
                } catch { setErr(t('nl_err')); }
                finally { setSending(false); }
              }}>
                <input type="email" required placeholder="email@exemple.dz" value={email} onChange={(e) => setEmail(e.target.value)} />
                <button type="submit" disabled={sending}>{sending ? '…' : t('foot_sub')}</button>
              </form>
            )}
            {!sub && err && <p className="nl-err">{err}</p>}
          </div>
        </div>
      </div>
      <div className="ftr-bot">
        <span>© {new Date().getFullYear()} SARL World Business Plus. {t('rights')}</span>
        <span className="ftr-badge"><Icon name="badge" size={14} /> {t('agreed')}</span>
      </div>
    </footer>
  );
}
