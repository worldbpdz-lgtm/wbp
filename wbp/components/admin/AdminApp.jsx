'use client';
import React, { createContext, useContext, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ensureWorker, usePushDevice } from '@/components/push-client';
import { useInstallApp } from '@/components/admin/install-app';

// ============================================================================
// L'application de bureau « WBP Admin », côté page.
// ----------------------------------------------------------------------------
// Une seule source de vérité pour tout le back-office :
//   • push     notifications de CET ordinateur (état, activer, préférences…),
//              réactivées toutes seules quand le même compte se reconnecte ;
//   • install  installation de l'app (bouton, consignes selon le navigateur).
// Et trois comportements d'application :
//   • le service worker /admin-sw.js est enregistré à chaque ouverture ;
//   • un clic sur une notification ouvre l'écran voulu sans recharger ;
//   • relancer l'app (raccourci « Commandes », menu Démarrer…) réutilise la
//     fenêtre ouverte au lieu d'en ouvrir une autre (launch_handler).
// ============================================================================

const Ctx = createContext(null);

function inAdmin(url) {
  try {
    const u = new URL(url, window.location.origin);
    if (u.origin !== window.location.origin) return null;
    if (u.pathname !== '/admin' && !u.pathname.startsWith('/admin/')) return null;
    return `${u.pathname}${u.search}${u.hash}`;
  } catch { return null; }
}

export function AdminAppProvider({ email, children }) {
  const router = useRouter();
  const push = usePushDevice({ scope: '/admin', swUrl: '/admin-sw.js', email, auto: true });
  const install = useInstallApp();

  useEffect(() => { ensureWorker('/admin', '/admin-sw.js').catch(() => {}); }, []);

  // Clic sur une notification (message du service worker).
  useEffect(() => {
    const sw = navigator.serviceWorker;
    if (!sw) return undefined;
    const onMsg = (e) => {
      if (e?.data?.type !== 'wbp-open') return;
      const to = inAdmin(e.data.url);
      if (to) router.push(to);
    };
    sw.addEventListener('message', onMsg);
    return () => sw.removeEventListener('message', onMsg);
  }, [router]);

  // Relance de l'app déjà ouverte : on va à l'écran demandé (raccourci), mais
  // un simple clic sur l'icône laisse l'écran en cours tel quel.
  useEffect(() => {
    if (!('launchQueue' in window)) return;
    window.launchQueue.setConsumer((params) => {
      const to = params?.targetURL ? inAdmin(params.targetURL) : null;
      if (!to) return;
      const here = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (to !== here && to !== '/admin') router.push(to);
    });
  }, [router]);

  return <Ctx.Provider value={{ push, install, email }}>{children}</Ctx.Provider>;
}

/** { push, install, email } — null hors du back-office. */
export function useAdminApp() { return useContext(Ctx); }
