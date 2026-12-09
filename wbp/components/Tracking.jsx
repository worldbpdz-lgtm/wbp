'use client';
// ============================================================================
// Google Analytics 4 + suivi des conversions.
// ----------------------------------------------------------------------------
// Quatre conversions, importables ensuite dans Google Ads :
//   generate_lead       — demande de devis (ou commande) envoyée
//   whatsapp_click      — clic sur un lien wa.me
//   phone_click         — clic sur un lien tel:
//   datasheet_download  — clic sur une fiche technique (PDF)
// Les trois derniers sont captés par un seul écouteur de clics délégué : aucun
// bouton du site n'a besoin d'être modifié pour être suivi. La demande de devis
// émet l'événement « wbp:lead » (QuoteModal) que ce composant relaie.
// Sans identifiant GA (lib/site.js), rien n'est chargé.
// ============================================================================
import { useEffect } from 'react';
import Script from 'next/script';
import { GA_ID as RAW_GA_ID } from '@/lib/site';

// Un identifiant mal formé ne doit jamais finir dans le script inline.
const GA_ID = /^G-[A-Z0-9]{4,16}$/.test(RAW_GA_ID) ? RAW_GA_ID : '';

function send(name, params = {}) {
  try {
    if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
    window.gtag('event', name, params);
  } catch { /* le suivi ne doit jamais casser la page */ }
}

export function trackLead(params = {}) {
  try { window.dispatchEvent(new CustomEvent('wbp:lead', { detail: params })); } catch { /* ignore */ }
}

export default function Tracking() {
  // Pages vues : GA4 suit lui-même les navigations côté client (mesure
  // améliorée « changements d'historique »), rien à envoyer à la main.
  useEffect(() => {
    if (!GA_ID) return undefined;
    const onClick = (e) => {
      const a = e.target?.closest?.('a[href]');
      if (!a) return;
      const href = a.getAttribute('href') || '';
      if (/^https?:\/\/(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com)\//i.test(href)) {
        send('whatsapp_click', { link_url: href.split('?')[0], page_path: window.location.pathname });
      } else if (/^tel:/i.test(href)) {
        send('phone_click', { phone: href.slice(4), page_path: window.location.pathname });
      } else if (/\.pdf(\?|#|$)/i.test(href) || a.hasAttribute('download') || a.classList.contains('pp-doc-btn')) {
        const file = decodeURIComponent((href.split('?')[0].split('/').pop() || 'document'));
        send('datasheet_download', { file_name: file.slice(0, 100), page_path: window.location.pathname });
      }
    };
    const onLead = (e) => send('generate_lead', { ...(e.detail || {}), page_path: window.location.pathname });
    document.addEventListener('click', onClick, true);
    window.addEventListener('wbp:lead', onLead);
    return () => { document.removeEventListener('click', onClick, true); window.removeEventListener('wbp:lead', onLead); };
  }, []);

  if (!GA_ID) return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
      <Script id="ga4" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${GA_ID}',{send_page_view:true});`}
      </Script>
    </>
  );
}
