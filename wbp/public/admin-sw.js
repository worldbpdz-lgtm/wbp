/* ============================================================================
   WBP — service worker du BACK-OFFICE (/admin) et de l'app de bureau
   « WBP Admin » (Windows, Mac).
   ----------------------------------------------------------------------------
   Enregistré avec la portée /admin par components/admin/AdminShell.jsx, à
   chaque ouverture du back-office.

   Ce qu'il fait :
     • NOTIFICATIONS PUSH : nouvelle commande, devis, message… Une alerte
       Windows / Mac s'affiche même fenêtre fermée ; un clic ouvre le bon écran
       dans la fenêtre de l'app. Commandes et devis restent affichés jusqu'au
       clic. Si le back-office est déjà au premier plan, pas d'alerte système en
       double : la page affiche sa propre alerte, avec le son.
     • BADGE : le nombre de demandes à traiter s'affiche sur l'icône de l'app
       (barre des tâches Windows, Dock du Mac).
     • HORS CONNEXION : un écran « Pas de connexion » au lieu de la page
       d'erreur du navigateur, qui se recharge seul au retour du réseau.

   SÉCURITÉ : il ne met en cache AUCUNE page ni donnée du back-office — seuls
   l'écran hors connexion et l'icône sont gardés. Un ordinateur partagé ou volé
   ne révèle donc ni commande, ni client, ni prix.

   Pour forcer la mise à jour sur tous les ordinateurs : incrémenter VERSION.
   ============================================================================ */
const VERSION = 'wbp-admin-v2';
const SCOPE_PATH = '/admin';
const OFFLINE_URL = '/admin-offline.html';
const ICON = '/admin-icon-192.png';
const CACHE = `${VERSION}-offline`;

const inScope = (u) => {
  try { const p = new URL(u, self.location.origin).pathname; return p === SCOPE_PATH || p.startsWith(`${SCOPE_PATH}/`); } catch { return false; }
};

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Une par une : une ressource absente ne doit pas bloquer l'installation.
    await Promise.all([OFFLINE_URL, ICON].map((u) => cache.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('wbp-admin-') && !k.startsWith(VERSION)).map((k) => caches.delete(k)));
    // Préchargement des navigations : la page part au réseau pendant que le
    // service worker démarre — aucune latence ajoutée à l'ouverture.
    if (self.registration.navigationPreload) { try { await self.registration.navigationPreload.enable(); } catch { /* non pris en charge */ } }
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => { if (e.data === 'skip-waiting') self.skipWaiting(); });

// -- Navigation : toujours le réseau ; l'écran hors connexion en secours. -----
// Seules les ouvertures de page (GET) du back-office passent ici. Les appels
// /api, les actions serveur, les fichiers de Next et Supabase ne sont jamais
// touchés.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.mode !== 'navigate' || req.method !== 'GET' || !inScope(req.url)) return;
  event.respondWith((async () => {
    try {
      const pre = await event.preloadResponse;
      if (pre) return pre;
      return await fetch(req);
    } catch {
      const cached = await caches.match(OFFLINE_URL, { cacheName: CACHE });
      return cached || Response.error();
    }
  })());
});

/* ============================================================================
   NOTIFICATIONS PUSH
   ----------------------------------------------------------------------------
   Le serveur (lib/push.js) envoie un JSON chiffré :
     { title, body, url, tag, kind, id, badge, at }
   ============================================================================ */
const PERSISTENT = new Set(['order', 'quote']);
// Chrome et Edge acceptent qu'un push n'affiche rien quand le site est au
// premier plan. Safari et Firefox, non : ils finiraient par couper
// l'abonnement — on y affiche donc toujours l'alerte.
const CHROMIUM = /Chrome\/|Chromium\/|Edg\//.test(self.navigator.userAgent || '');

async function setBadge(n) {
  if (typeof n !== 'number' || !self.navigator || !('setAppBadge' in self.navigator)) return;
  try { if (n > 0) await self.navigator.setAppBadge(n); else await self.navigator.clearAppBadge(); } catch { /* non pris en charge */ }
}

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch {
    try { data = { body: event.data ? event.data.text() : '' }; } catch { data = {}; }
  }
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const admin = wins.filter((w) => inScope(w.url));
    const inFront = admin.some((w) => w.focused && w.visibilityState === 'visible');

    if (!(inFront && CHROMIUM && data.kind !== 'test')) {
      const options = {
        body: data.body || '',
        icon: ICON,
        data: { url: data.url || `${SCOPE_PATH}/notifications`, kind: data.kind || null, id: data.id || null },
        timestamp: data.at ? Date.parse(data.at) : Date.now(),
        // Une commande ou un devis reste à l'écran jusqu'au clic : on ne le
        // rate pas en revenant de pause.
        requireInteraction: PERSISTENT.has(data.kind),
      };
      if (data.tag) { options.tag = data.tag; options.renotify = true; }
      await self.registration.showNotification(data.title || 'WBP Admin', options);
    }
    await setBadge(data.badge);
    // Le back-office ouvert rafraîchit ses compteurs et affiche son alerte.
    for (const w of wins) w.postMessage({ type: 'wbp-push', payload: data });
  })());
});

// Un clic ouvre l'écran concerné : dans la fenêtre déjà ouverte s'il y en a
// une (au premier plan), sinon dans une nouvelle fenêtre de l'app.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || SCOPE_PATH, self.location.origin);
  // On n'ouvre jamais d'adresse hors du back-office.
  const url = target.origin === self.location.origin && inScope(target.href) ? target.href : new URL(SCOPE_PATH, self.location.origin).href;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const admin = wins.filter((w) => inScope(w.url));
    const win = admin.find((w) => w.focused) || admin[0];
    if (win) {
      try { await win.focus(); } catch { /* déjà au premier plan */ }
      // Les écrans du back-office écoutent « wbp-open » et changent de page
      // sans recharger (AdminShell). La connexion et l'impression n'ont pas
      // cette écoute : on y navigue directement.
      const path = new URL(win.url).pathname;
      const shell = !path.startsWith(`${SCOPE_PATH}/login`) && !path.startsWith(`${SCOPE_PATH}/print`);
      if (shell) { try { win.postMessage({ type: 'wbp-open', url }); return; } catch { /* fenêtre inaccessible */ } }
      try { await win.navigate(url); return; } catch { /* fenêtre non contrôlée */ }
    }
    await self.clients.openWindow(url);
  })());
});

// Le service push a renouvelé l'abonnement (rare) : on prévient le serveur,
// qui reprend les préférences de l'ancien.
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil((async () => {
    try {
      const res = await fetch('/api/push', { credentials: 'include', cache: 'no-store' });
      const info = await res.json();
      if (!info?.publicKey) return;
      const pad = '='.repeat((4 - (info.publicKey.length % 4)) % 4);
      const raw = atob((info.publicKey + pad).replace(/-/g, '+').replace(/_/g, '/'));
      const key = Uint8Array.from(raw, (c) => c.charCodeAt(0));
      const sub = await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      await fetch('/api/push', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: sub.toJSON(), scope: SCOPE_PATH, oldEndpoint: event.oldSubscription?.endpoint || null }),
      });
    } catch { /* l'app se réabonnera à sa prochaine ouverture */ }
  })());
});
