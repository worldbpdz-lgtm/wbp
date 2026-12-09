'use client';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { saveSetting } from '@/app/(main)/admin/actions';
import { SOCIALS, BUILTIN_BUTTONS, EXTRA_ICONS, MAX_EXTRA, normalizeSocial, safeHttpUrl } from '@/lib/links';

// ============================================================================
// Réglages de la page /qr (celle qu'ouvre le QR code imprimé).
// Le QR ne change jamais : on modifie ici ce qu'il affiche.
// ============================================================================

const DAY_NAMES = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const LABELS = { 'call-number': 'Numéro composé', 'call-fixed': 'Fixe composé', whatsapp: 'WhatsApp', call: 'Appeler', website: 'Site web', catalog: 'Catalogue', quote: 'Devis', email: 'E-mail', maps: 'Itinéraire', vcard: 'Fiche contact', share: 'Partage' };
const PLACEHOLDERS = {
  facebook: 'facebook.com/wbp.dz  ou  wbp.dz', instagram: 'instagram.com/wbp.dz  ou  @wbp.dz', tiktok: '@wbp.dz',
  youtube: '@wbp-dz', linkedin: 'linkedin.com/company/world-business-plus', snapchat: '@wbp.dz', telegram: 't.me/wbp_dz', x: '@wbp_dz',
};

export default function LinksManager({ links, stats }) {
  const router = useRouter();
  const [soc, setSoc] = useState({ ...links.socials });
  const [btn, setBtn] = useState({ ...links.buttons });
  const [maps, setMaps] = useState(links.maps_url || '');
  const [wa, setWa] = useState({ ...links.wa_message });
  const [ann, setAnn] = useState({ ...links.announce });
  const [hours, setHours] = useState({ ...links.hours, days: [...links.hours.days] });
  const [extra, setExtra] = useState(links.extra.map((x) => ({ ...x, label: { ...x.label } })));
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const socialErr = (id) => soc[id] && !normalizeSocial(id, soc[id]);
  const extraErr = (x) => x.url && !safeHttpUrl(x.url);
  const hasErrors = SOCIALS.some((s) => socialErr(s.id)) || extra.some(extraErr) || (maps && !safeHttpUrl(maps)) || hours.open >= hours.close;

  const setX = (i, patch) => setExtra((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch, label: { ...x.label, ...(patch.label || {}) } } : x)));
  const move = (i, d) => setExtra((xs) => { const a = [...xs]; const j = i + d; if (j < 0 || j >= a.length) return a; [a[i], a[j]] = [a[j], a[i]]; return a; });

  const save = async () => {
    if (hasErrors) { setMsg('Corrigez les champs en rouge.'); return; }
    setBusy(true); setMsg('');
    let r;
    try {
      r = await saveSetting('links', { socials: soc, buttons: btn, maps_url: maps, wa_message: wa, announce: ann, hours, extra });
    } catch { r = { ok: false, error: 'Session expirée — reconnectez-vous.' }; }
    setBusy(false);
    setMsg(r?.ok ? 'Enregistré ✓ — la page /qr est à jour.' : (r?.error || 'Erreur'));
    if (r?.ok) router.refresh();
    setTimeout(() => setMsg(''), 3500);
  };

  const filled = SOCIALS.filter((s) => soc[s.id] && !socialErr(s.id)).length;

  return (
    <div className="adm-card-form" style={{ marginBottom: 18 }} id="page-qr">
      <h2 className="adm-sec-t">Page QR code — wbp-dz.com/qr</h2>
      <p className="adm-sub" style={{ marginBottom: 14 }}>
        Le QR code imprimé ouvre cette page : animation WBP, WhatsApp, appel, site, catalogue, devis, itinéraire,
        réseaux sociaux… Le code ne change jamais — modifiez ici ce qu’il affiche, sans rien réimprimer.
        Un réseau laissé vide n’apparaît pas.
      </p>

      {/* ---------- Statistiques + fichiers ---------- */}
      <div className="adm-qr-top">
        <div className="adm-qr-stats">
          <div><b>{stats?.views ?? '—'}</b><span>ouvertures (30 j)</span></div>
          <div><b>{stats?.visitors ?? '—'}</b><span>personnes</span></div>
          <div><b>{stats?.clicks ?? '—'}</b><span>clics sur un bouton</span></div>
        </div>
        {stats?.top?.length > 0 && (
          <div className="adm-qr-top-list">
            {stats.top.map(([k, n]) => <span key={k} className="adm-tag blue">{LABELS[k] || SOCIALS.find((s) => s.id === k)?.name || k} · {n}</span>)}
          </div>
        )}
        <div className="adm-actions">
          <a className="adm-btn" href="/qr" target="_blank" rel="noopener noreferrer">Voir la page</a>
          <a className="adm-btn" href="/qr/WBP-QR-impression.svg" download>QR vectoriel (SVG)</a>
          <a className="adm-btn" href="/qr/WBP-QR-impression.png" download>QR (PNG)</a>
          <a className="adm-btn" href="/qr/WBP-QR-anime-story.mp4" download>Vidéo animée</a>
        </div>
      </div>

      <div className="adm-form">
        {/* ---------- Réseaux sociaux ---------- */}
        <h3 className="adm-qr-h">Réseaux sociaux <small className="adm-muted">({filled} affiché{filled > 1 ? 's' : ''})</small></h3>
        <p className="adm-muted" style={{ margin: '-4px 0 6px' }}>Collez le lien du profil ou juste l’identifiant (@…).</p>
        <div className="adm-grid2">
          {SOCIALS.map((s) => (
            <label key={s.id}>
              {s.name}
              <input value={soc[s.id] || ''} onChange={(e) => setSoc({ ...soc, [s.id]: e.target.value })} placeholder={PLACEHOLDERS[s.id]} dir="ltr"
                style={socialErr(s.id) ? { borderColor: '#d93025', background: '#fff6f5' } : undefined} />
              {socialErr(s.id)
                ? <small style={{ color: '#d93025' }}>Ce n’est pas un lien {s.name} valide.</small>
                : soc[s.id] ? <small className="adm-muted" style={{ wordBreak: 'break-all' }}>→ {normalizeSocial(s.id, soc[s.id])}</small> : null}
            </label>
          ))}
        </div>

        {/* ---------- Boutons ---------- */}
        <h3 className="adm-qr-h">Boutons affichés</h3>
        <div className="adm-qr-toggles">
          {BUILTIN_BUTTONS.map(([id, name]) => (
            <label key={id} className="adm-switch">
              <input type="checkbox" checked={btn[id] !== false} onChange={(e) => setBtn({ ...btn, [id]: e.target.checked })} />
              <span className="adm-switch-track" aria-hidden="true"><span className="adm-switch-knob" /></span>
              <span className="adm-switch-txt"><b>{name}</b></span>
            </label>
          ))}
        </div>
        <p className="adm-muted" style={{ margin: 0 }}>Numéros, e-mail, WhatsApp et adresse viennent du bloc « WhatsApp & contact » ci-dessus.</p>

        <label>Lien Google Maps (optionnel — sinon recherche automatique de l’adresse)
          <input value={maps} onChange={(e) => setMaps(e.target.value)} placeholder="https://maps.app.goo.gl/…" dir="ltr"
            style={maps && !safeHttpUrl(maps) ? { borderColor: '#d93025', background: '#fff6f5' } : undefined} />
        </label>

        {/* ---------- WhatsApp & annonce ---------- */}
        <h3 className="adm-qr-h">Message WhatsApp pré-rempli</h3>
        <div className="adm-grid3">
          {['fr', 'en', 'ar'].map((l) => (
            <label key={l}>{l.toUpperCase()}<textarea rows={2} value={wa[l]} onChange={(e) => setWa({ ...wa, [l]: e.target.value })} dir={l === 'ar' ? 'rtl' : 'ltr'} maxLength={300} /></label>
          ))}
        </div>

        <h3 className="adm-qr-h">Annonce (optionnel — bandeau jaune en haut, ex. promo, salon)</h3>
        <div className="adm-grid3">
          {['fr', 'en', 'ar'].map((l) => (
            <label key={l}>{l.toUpperCase()}<input value={ann[l]} onChange={(e) => setAnn({ ...ann, [l]: e.target.value })} dir={l === 'ar' ? 'rtl' : 'ltr'} maxLength={160} placeholder={l === 'fr' ? 'Nouveau : écrans MAXHUB V7 en stock' : ''} /></label>
          ))}
        </div>

        {/* ---------- Horaires ---------- */}
        <h3 className="adm-qr-h">Horaires (badge « Ouvert / Fermé » calculé à l’heure d’Alger)</h3>
        <div className="adm-actions" style={{ gap: 6 }}>
          {DAY_NAMES.map((d, i) => {
            const on = hours.days.includes(i);
            return (
              <button key={i} type="button" className={`adm-btn sm${on ? ' primary' : ''}`} aria-pressed={on}
                onClick={() => setHours({ ...hours, days: on ? hours.days.filter((x) => x !== i) : [...hours.days, i].sort() })}>{d}</button>
            );
          })}
        </div>
        <div className="adm-grid2">
          <label>Ouverture<input type="time" value={hours.open} onChange={(e) => setHours({ ...hours, open: e.target.value })} /></label>
          <label>Fermeture<input type="time" value={hours.close} onChange={(e) => setHours({ ...hours, close: e.target.value })}
            style={hours.open >= hours.close ? { borderColor: '#d93025' } : undefined} /></label>
        </div>

        {/* ---------- Liens personnalisés ---------- */}
        <h3 className="adm-qr-h">Liens personnalisés <small className="adm-muted">({extra.length}/{MAX_EXTRA}) — catalogue PDF, vidéo, formulaire…</small></h3>
        {extra.map((x, i) => (
          <div key={i} className="adm-qr-extra">
            <div className="adm-grid3">
              {['fr', 'en', 'ar'].map((l) => (
                <label key={l}>Titre {l.toUpperCase()}<input value={x.label[l] || ''} onChange={(e) => setX(i, { label: { [l]: e.target.value } })} dir={l === 'ar' ? 'rtl' : 'ltr'} maxLength={60} /></label>
              ))}
            </div>
            <div className="adm-grid2">
              <label>Lien<input value={x.url} onChange={(e) => setX(i, { url: e.target.value })} placeholder="https://…" dir="ltr"
                style={extraErr(x) ? { borderColor: '#d93025', background: '#fff6f5' } : undefined} /></label>
              <label>Icône
                <select value={x.icon} onChange={(e) => setX(i, { icon: e.target.value })}>
                  {EXTRA_ICONS.map((ic) => <option key={ic} value={ic}>{ic}</option>)}
                </select>
              </label>
            </div>
            <div className="adm-actions">
              <button type="button" className="adm-btn sm" onClick={() => move(i, -1)} disabled={i === 0}>↑ Monter</button>
              <button type="button" className="adm-btn sm" onClick={() => move(i, 1)} disabled={i === extra.length - 1}>↓ Descendre</button>
              <button type="button" className="adm-btn sm danger" onClick={() => setExtra((xs) => xs.filter((_, j) => j !== i))}>Supprimer</button>
            </div>
          </div>
        ))}
        {extra.length < MAX_EXTRA && (
          <div><button type="button" className="adm-btn" onClick={() => setExtra((xs) => [...xs, { label: { fr: '', en: '', ar: '' }, url: '', icon: 'link' }])}>+ Ajouter un lien</button></div>
        )}
      </div>

      <div className="adm-actions" style={{ marginTop: 16 }}>
        <button className="adm-btn primary" disabled={busy} onClick={save}>{busy ? '…' : 'Enregistrer la page QR'}</button>
        {msg && <span className="adm-muted" style={{ alignSelf: 'center' }}>{msg}</span>}
      </div>
    </div>
  );
}
