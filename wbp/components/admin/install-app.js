'use client';
import { useCallback, useEffect, useState } from 'react';

// ============================================================================
// Installer le back-office comme application de bureau « WBP Admin ».
// ----------------------------------------------------------------------------
// Selon l'appareil :
//   chrome / edge   bouton « Installer » (événement beforeinstallprompt, capté
//                   dès le chargement par app/admin/layout.js), sinon l'icône
//                   d'installation à droite de la barre d'adresse ;
//   safari-mac      menu Fichier → Ajouter au Dock (macOS Sonoma et plus) ;
//   firefox         pas d'installation possible : ouvrir dans Chrome ou Edge ;
//   phone / tablet  on dirige vers l'app mobile WBP (/mobile), faite pour le
//                   téléphone et qui a déjà ses notifications.
// ============================================================================

const INSTALLED_KEY = 'wbp.admin.installed';

export function detectPlatform() {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent || '';
  const touchMac = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  if (/iPhone|iPod/.test(ua) || (/Android/.test(ua) && /Mobile/.test(ua))) return 'phone';
  if (/iPad/.test(ua) || touchMac || /Android/.test(ua)) return 'tablet';
  if (/Firefox\//.test(ua)) return 'firefox';
  if (/Edg\//.test(ua)) return 'edge';
  if (/Chrome\/|Chromium\/|OPR\//.test(ua)) return 'chrome';
  if (/Macintosh/.test(ua) && /Safari\//.test(ua)) return 'safari-mac';
  return 'other';
}

export function inAppWindow() {
  if (typeof window === 'undefined') return false;
  const mq = (m) => window.matchMedia?.(`(display-mode: ${m})`).matches;
  return mq('standalone') || mq('window-controls-overlay') || mq('minimal-ui') || window.navigator.standalone === true;
}

function readInstalled() { try { return localStorage.getItem(INSTALLED_KEY) === '1'; } catch { return false; } }
function writeInstalled(v) { try { if (v) localStorage.setItem(INSTALLED_KEY, '1'); else localStorage.removeItem(INSTALLED_KEY); } catch { /* stockage bloqué */ } }

/**
 * @returns {{ ready, platform, inApp, installed, canPrompt, phone, install }}
 *   inApp      on est DANS la fenêtre de l'application
 *   installed  l'app est installée sur cet ordinateur (vu ici auparavant)
 *   canPrompt  le navigateur propose l'installation maintenant (bouton)
 *   install()  ouvre la fenêtre d'installation ; → 'accepted' | 'dismissed' | 'unavailable'
 */
export function useInstallApp() {
  const [s, setS] = useState({ ready: false, platform: 'other', inApp: false, installed: false, canPrompt: false });

  const sync = useCallback(() => {
    const inApp = inAppWindow();
    const canPrompt = typeof window !== 'undefined' && !!window.__wbpBip;
    if (inApp) writeInstalled(true);
    // Le navigateur propose l'installation : l'app n'est donc pas (ou plus) installée.
    if (canPrompt) writeInstalled(false);
    setS({ ready: true, platform: detectPlatform(), inApp, installed: inApp || readInstalled(), canPrompt });
  }, []);

  useEffect(() => {
    sync();
    // Filet si le script de app/admin/layout.js n'a pas tourné (arrivée sur
    // /admin par une navigation interne depuis le site public).
    const onBip = (e) => { e.preventDefault(); window.__wbpBip = e; sync(); };
    const onInstalled = () => { window.__wbpBip = null; writeInstalled(true); sync(); };
    window.addEventListener('beforeinstallprompt', onBip);
    window.addEventListener('wbp-installable', sync);
    window.addEventListener('wbp-installed', sync);
    window.addEventListener('appinstalled', onInstalled);
    const mq = window.matchMedia?.('(display-mode: standalone)');
    mq?.addEventListener?.('change', sync);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBip);
      window.removeEventListener('wbp-installable', sync);
      window.removeEventListener('wbp-installed', sync);
      window.removeEventListener('appinstalled', onInstalled);
      mq?.removeEventListener?.('change', sync);
    };
  }, [sync]);

  const install = useCallback(async () => {
    const e = typeof window !== 'undefined' ? window.__wbpBip : null;
    if (!e) return 'unavailable';
    try {
      await e.prompt();
      const choice = await e.userChoice;
      // L'événement ne sert qu'une fois ; Chrome en renverra un s'il le faut.
      window.__wbpBip = null;
      if (choice?.outcome === 'accepted') writeInstalled(true);
      sync();
      return choice?.outcome || 'dismissed';
    } catch {
      return 'unavailable';
    }
  }, [sync]);

  const phone = s.platform === 'phone' || s.platform === 'tablet';
  return { ...s, phone, install };
}

/** Comment installer, en une phrase, quand il n'y a pas de bouton. */
export function installHint(platform) {
  switch (platform) {
    case 'chrome': return 'Dans Chrome : icône « Installer » à droite de la barre d’adresse, ou menu ⋮ → Caster, enregistrer et partager → Installer.';
    case 'edge': return 'Dans Edge : icône « Application disponible » à droite de la barre d’adresse, ou menu … → Applications → Installer ce site.';
    case 'safari-mac': return 'Dans Safari : menu Fichier → Ajouter au Dock (macOS Sonoma ou plus récent).';
    case 'firefox': return 'Firefox ne sait pas installer d’application : ouvrez le back-office dans Chrome ou Edge pour l’installer.';
    case 'phone':
    case 'tablet': return 'Sur téléphone et tablette, utilisez l’app mobile WBP : elle vous prévient à chaque commande, devis ou question.';
    default: return 'Ouvrez le back-office dans Chrome ou Edge pour l’installer comme une application.';
  }
}
