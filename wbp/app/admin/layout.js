// ============================================================================
// Tout /admin (connexion comprise) : l'application de bureau « WBP Admin ».
// ----------------------------------------------------------------------------
// Ce qui rend le back-office installable sur Windows et Mac (Chrome, Edge,
// Safari « Ajouter au Dock ») :
//   • le manifeste /wbp-admin.webmanifest — nom « WBP Admin », icône sombre
//     (différente de l'app mobile, blanche), démarrage sur /admin, fenêtre à
//     part, raccourcis Commandes / Devis / Messages / Nouvelle commande ;
//   • le service worker /admin-sw.js, enregistré par AdminShell : notifications
//     push, badge de l'icône, écran « hors connexion ». Il ne garde AUCUNE page
//     du back-office sur l'ordinateur.
//
// Le petit script ci-dessous capte l'événement « beforeinstallprompt » dès le
// chargement de la page : Chrome ne l'envoie qu'une fois, parfois avant que
// React ait démarré. Le bouton « Installer l'application » le réutilise.
// ============================================================================

export const metadata = {
  applicationName: 'WBP Admin',
  manifest: '/wbp-admin.webmanifest',
  robots: { index: false, follow: false, nocache: true },
  appleWebApp: { capable: true, title: 'WBP Admin', statusBarStyle: 'default' },
  icons: {
    icon: [
      { url: '/admin-icon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/admin-icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/admin-icon-180.png', sizes: '180x180', type: 'image/png' }],
  },
};

// Barre de titre de la fenêtre de l'app : même gris clair que la barre du
// haut du back-office, pour un rendu « application » plutôt que « site ».
export const viewport = { themeColor: '#F6F7F9' };

const CAPTURE = `(function(){try{var w=window;
w.addEventListener('beforeinstallprompt',function(e){e.preventDefault();w.__wbpBip=e;w.dispatchEvent(new Event('wbp-installable'));});
w.addEventListener('appinstalled',function(){w.__wbpBip=null;try{localStorage.setItem('wbp.admin.installed','1')}catch(_){}w.dispatchEvent(new Event('wbp-installed'));});
}catch(_){}})();`;

export default function AdminRootLayout({ children }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: CAPTURE }} />
      {children}
    </>
  );
}
