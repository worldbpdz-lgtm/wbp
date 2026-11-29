'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/primitives';
import { useAdminApp } from '@/components/admin/AdminApp';
import { installHint } from '@/components/admin/install-app';

// ============================================================================
// Bandeau du tableau de bord : « recevez les commandes en direct ici ».
// ----------------------------------------------------------------------------
// Il propose, selon CET appareil, ce qui manque encore :
//   ordinateur  installer l'app WBP Admin + activer les notifications ;
//   app ouverte notifications désactivées → les activer ;
//   bloquées    expliquer où les autoriser ;
//   téléphone   ouvrir l'app mobile WBP, faite pour le téléphone.
// Fermé, il revient au bout de 14 jours : un réglage oublié coûte une commande
// manquée. Rien à proposer → rien d'affiché.
// ============================================================================

const KEY = 'wbp.admin.appcta.hidden';
const DAYS = 14;

export default function AppInstallCta() {
  const app = useAdminApp();
  const [hidden, setHidden] = useState(true);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    try {
      const at = Number(localStorage.getItem(KEY) || 0);
      setHidden(at > 0 && Date.now() - at < DAYS * 86400000);
    } catch { setHidden(false); }
  }, []);

  if (!app || hidden) return null;
  const { push, install } = app;
  if (!install.ready || push.state === 'loading') return null;

  const close = () => {
    try { localStorage.setItem(KEY, String(Date.now())); } catch { /* stockage bloqué */ }
    setHidden(true);
  };
  const say = (m) => { setMsg(m); setTimeout(() => setMsg(''), 6000); };
  const enable = async () => { if (await push.enable()) say('Notifications activées ✓ — une notification de test arrive.'); };
  const doInstall = async () => {
    const r = await install.install();
    if (r === 'accepted') say('Application installée ✓ — WBP Admin s’ouvre dans sa propre fenêtre.');
  };

  const pushOff = push.state === 'off';
  const installable = !install.phone && ['chrome', 'edge', 'safari-mac'].includes(install.platform);
  const needInstall = !install.inApp && !install.installed && (install.canPrompt || installable);

  let view = null;
  if (install.phone) {
    view = {
      icon: 'phone',
      title: 'Sur téléphone, utilisez l’app WBP',
      text: 'Elle vous prévient à chaque commande, devis ou question, même fermée.',
      actions: <Link className="adm-btn primary sm" href="/mobile">Ouvrir l’app mobile</Link>,
    };
  } else if (needInstall) {
    view = {
      icon: 'monitor',
      title: 'Installez WBP Admin sur cet ordinateur',
      text: 'Une fenêtre à part, une icône dans la barre des tâches et une alerte à chaque commande, devis ou message, même fenêtre fermée.',
      hint: install.canPrompt ? null : installHint(install.platform),
      actions: (
        <>
          {install.canPrompt && <button type="button" className="adm-btn primary sm" onClick={doInstall}><Icon name="download" size={15} /> Installer l’application</button>}
          {pushOff && <button type="button" className={`adm-btn sm${install.canPrompt ? '' : ' primary'}`} disabled={push.busy} onClick={enable}><Icon name="bell" size={15} /> {push.busy ? '…' : 'Activer les notifications'}</button>}
        </>
      ),
    };
  } else if (pushOff) {
    view = {
      icon: 'bell',
      title: 'Activez les notifications sur cet ordinateur',
      text: 'Une alerte Windows / Mac à chaque commande, devis ou message, même l’application fermée.',
      actions: <button type="button" className="adm-btn primary sm" disabled={push.busy} onClick={enable}>{push.busy ? '…' : 'Activer'}</button>,
    };
  } else if (push.state === 'denied') {
    view = {
      icon: 'alert',
      title: 'Notifications bloquées sur cet ordinateur',
      text: 'Autorisez-les pour être prévenu des nouvelles commandes, devis et messages.',
      actions: <Link className="adm-btn sm" href="/admin/notifications">Voir comment</Link>,
    };
  }

  if (!view && !msg) return null;
  return (
    <div className="app-cta" role="status">
      {view && (
        <>
          <span className="ic" aria-hidden="true"><Icon name={view.icon} size={19} /></span>
          <div className="tx">
            <b>{view.title}</b>
            <p>{view.text}</p>
            {view.hint && <p className="hint">{view.hint}</p>}
            {push.error && <p className="err">{push.error}</p>}
            {msg && <p className="ok">{msg}</p>}
          </div>
          <div className="act">{view.actions}</div>
          <button type="button" className="x" onClick={close} aria-label="Masquer ce bandeau" title="Masquer"><Icon name="close" size={15} /></button>
        </>
      )}
      {!view && msg && <div className="tx"><p className="ok">{msg}</p></div>}
    </div>
  );
}
