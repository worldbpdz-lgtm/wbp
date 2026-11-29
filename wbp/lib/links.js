// ============================================================================
// Page « liens » ouverte par le QR code (wbp-dz.com/qr).
// ----------------------------------------------------------------------------
// Un seul QR imprimé pour toujours : tout ce qu'il ouvre (réseaux sociaux,
// boutons, horaires, annonce) se règle depuis /admin/settings, sans jamais
// réimprimer le code.
//
// Ce fichier est partagé serveur / navigateur : il ne contient que des données
// et des fonctions pures. normalizeLinks() est appelée DEUX fois — à
// l'enregistrement (saveSetting) et à l'affichage (page /qr) — pour qu'aucune
// valeur, même écrite directement dans la base, ne puisse produire un lien
// javascript:, data: ou vers un domaine inattendu.
// ============================================================================

// Réseaux proposés, dans l'ordre d'affichage. `hosts` : domaines acceptés pour
// une URL collée telle quelle. `fromHandle` : URL construite à partir d'un
// simple identifiant (« wbp.dz » ou « @wbp.dz »).
export const SOCIALS = [
  { id: 'facebook',  name: 'Facebook',  color: '#0866FF', hosts: ['facebook.com', 'fb.com', 'fb.me', 'm.facebook.com'], fromHandle: (h) => `https://www.facebook.com/${h}` },
  { id: 'instagram', name: 'Instagram', color: '#E1306C', hosts: ['instagram.com', 'instagr.am'], fromHandle: (h) => `https://www.instagram.com/${h}` },
  { id: 'tiktok',    name: 'TikTok',    color: '#111111', hosts: ['tiktok.com', 'vm.tiktok.com'], fromHandle: (h) => `https://www.tiktok.com/@${h}` },
  { id: 'youtube',   name: 'YouTube',   color: '#FF0000', hosts: ['youtube.com', 'youtu.be', 'm.youtube.com'], fromHandle: (h) => `https://www.youtube.com/@${h}` },
  { id: 'linkedin',  name: 'LinkedIn',  color: '#0A66C2', hosts: ['linkedin.com'], fromHandle: (h) => `https://www.linkedin.com/company/${h}` },
  { id: 'snapchat',  name: 'Snapchat',  color: '#FFFC00', hosts: ['snapchat.com'], fromHandle: (h) => `https://www.snapchat.com/add/${h}` },
  { id: 'telegram',  name: 'Telegram',  color: '#26A5E4', hosts: ['t.me', 'telegram.me'], fromHandle: (h) => `https://t.me/${h}` },
  { id: 'x',         name: 'X',         color: '#111111', hosts: ['x.com', 'twitter.com'], fromHandle: (h) => `https://x.com/${h}` },
];

// Boutons intégrés de la page, avec leur interrupteur dans l'admin.
export const BUILTIN_BUTTONS = [
  ['whatsapp', 'WhatsApp'],
  ['call', 'Appeler'],
  ['website', 'Site web'],
  ['catalog', 'Catalogue produits'],
  ['quote', 'Demander un devis'],
  ['email', 'E-mail'],
  ['maps', 'Itinéraire (Google Maps)'],
  ['vcard', 'Enregistrer le contact'],
];

// Icônes possibles pour un lien personnalisé (clés de lib/icons.js).
export const EXTRA_ICONS = ['link', 'pdf', 'monitor', 'camera', 'shield', 'wifi', 'calendar', 'star', 'truck', 'headset', 'download', 'badge'];

export const MAX_EXTRA = 6;

export const LINKS_DEFAULTS = {
  // Comptes officiels de WBP (Pages Jaunes Algérie, Facebook, LinkedIn).
  // Modifiables dans /admin/settings → « Page QR code ».
  socials: {
    ...Object.fromEntries(SOCIALS.map((s) => [s.id, ''])),
    instagram: 'https://www.instagram.com/world.business.plus/',
    facebook: 'https://www.facebook.com/p/Sarl-World-Business-Plus-100064070048324/',
    linkedin: 'https://www.linkedin.com/company/world-business-plus/',
  },
  buttons: Object.fromEntries(BUILTIN_BUTTONS.map(([id]) => [id, true])),
  maps_url: '',
  wa_message: {
    fr: 'Bonjour WBP, je vous contacte depuis votre QR code.',
    en: 'Hello WBP, I am contacting you from your QR code.',
    ar: 'مرحبا WBP، أتواصل معكم من خلال رمز QR الخاص بكم.',
  },
  announce: { fr: '', en: '', ar: '' },
  hours: { days: [0, 1, 2, 3, 4], open: '08:30', close: '17:00' },
  extra: [],
};

const str = (v, max = 300) => (v == null ? '' : String(v).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max));
const tri = (v, max) => ({ fr: str(v?.fr, max), en: str(v?.en, max), ar: str(v?.ar, max) });
const hhmm = (v, fb) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || '')) ? String(v) : fb);

/** URL http(s) valide, ou '' — jamais javascript:, data:, vbscript:… */
export function safeHttpUrl(raw) {
  let v = str(raw, 600);
  if (!v) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(v)) v = 'https://' + v.replace(/^\/+/, '');
  try {
    const u = new URL(v);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    if (!u.hostname || !u.hostname.includes('.')) return '';
    if (u.username || u.password) return '';
    return u.toString();
  } catch { return ''; }
}

const hostMatches = (host, allowed) => {
  const h = host.toLowerCase().replace(/^www\./, '');
  return allowed.some((a) => h === a || h.endsWith('.' + a));
};

/**
 * Lien d'un réseau social : accepte une URL complète du bon domaine
 * (https://www.instagram.com/wbp.dz) ou un identifiant (wbp.dz, @wbp.dz).
 * Renvoie '' si la valeur ne correspond pas au réseau.
 */
export function normalizeSocial(id, raw) {
  const def = SOCIALS.find((s) => s.id === id);
  const v = str(raw, 600);
  if (!def || !v) return '';
  // Un identifiant peut contenir des points (« wbp.dz ») : on ne le prend pour
  // une URL que s'il a un schéma, une barre oblique ou le domaine du réseau.
  const looksUrl = /^[a-z][a-z0-9+.-]*:/i.test(v) || v.includes('/') || hostMatches(v.split(/[/?#]/)[0], def.hosts);
  if (looksUrl) {
    const u = safeHttpUrl(v);
    if (!u) return '';
    const host = new URL(u).hostname;
    if (!hostMatches(host, def.hosts)) return '';
    return u.replace(/^http:/, 'https:');
  }
  const handle = v.replace(/^@+/, '');
  if (!/^[A-Za-z0-9._-]{1,80}$/.test(handle)) return '';
  return def.fromHandle(handle);
}

/** Nettoie entièrement la valeur du réglage `links`. */
export function normalizeLinks(input) {
  const v = input && typeof input === 'object' ? input : {};
  const socials = {};
  // Pas encore réglé dans l'admin → comptes officiels par défaut.
  const src = v.socials && typeof v.socials === 'object' ? v.socials : LINKS_DEFAULTS.socials;
  for (const s of SOCIALS) socials[s.id] = normalizeSocial(s.id, src[s.id]);
  const buttons = {};
  for (const [id] of BUILTIN_BUTTONS) buttons[id] = v.buttons?.[id] !== false;
  const days = Array.isArray(v.hours?.days)
    ? [...new Set(v.hours.days.map((d) => parseInt(d, 10)).filter((d) => d >= 0 && d <= 6))].sort()
    : LINKS_DEFAULTS.hours.days;
  const extra = (Array.isArray(v.extra) ? v.extra : [])
    .map((x) => ({
      label: tri(x?.label, 60),
      url: safeHttpUrl(x?.url),
      icon: EXTRA_ICONS.includes(x?.icon) ? x.icon : 'link',
    }))
    .filter((x) => x.url && (x.label.fr || x.label.en || x.label.ar))
    .slice(0, MAX_EXTRA);
  const wa = tri(v.wa_message, 300);
  return {
    socials,
    buttons,
    maps_url: safeHttpUrl(v.maps_url),
    wa_message: {
      fr: wa.fr || LINKS_DEFAULTS.wa_message.fr,
      en: wa.en || LINKS_DEFAULTS.wa_message.en,
      ar: wa.ar || LINKS_DEFAULTS.wa_message.ar,
    },
    announce: tri(v.announce, 160),
    hours: {
      days,
      open: hhmm(v.hours?.open, LINKS_DEFAULTS.hours.open),
      close: hhmm(v.hours?.close, LINKS_DEFAULTS.hours.close),
    },
    extra,
  };
}

/** Numéro composable pour tel: — « 0560 01 82 06 » → « +213560018206 ». */
export function telHref(phone) {
  const d = String(phone || '').replace(/[^\d+]/g, '');
  if (!d) return '';
  if (d.startsWith('+')) return 'tel:' + d;
  if (d.startsWith('00')) return 'tel:+' + d.slice(2);
  if (d.startsWith('0')) return 'tel:+213' + d.slice(1);
  return 'tel:+' + d;
}

/** Ouvert maintenant ? Calculé à l'heure d'Alger, quel que soit le téléphone. */
export function openState(hours, now = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Algiers', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false,
    }).formatToParts(now);
    const get = (t) => parts.find((p) => p.type === t)?.value;
    const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
    const mins = parseInt(get('hour'), 10) % 24 * 60 + parseInt(get('minute'), 10);
    const [oh, om] = hours.open.split(':').map(Number);
    const [ch, cm] = hours.close.split(':').map(Number);
    return hours.days.includes(day) && mins >= oh * 60 + om && mins < ch * 60 + cm;
  } catch { return null; }
}

/** Libellé lisible d'un profil : « @world.business.plus », « Sarl World Business Plus ». */
export function socialLabel(id, url) {
  try {
    const parts = new URL(url).pathname.split('/').filter(Boolean).map(decodeURIComponent);
    if (!parts.length) return '';
    if (id === 'facebook') {
      const name = parts[0] === 'p' || parts[0] === 'pages' ? parts[1] || '' : parts[0];
      if (/^profile\.php$/i.test(name)) return '';
      return name.replace(/-\d{6,}$/, '').replace(/[-_.]+/g, ' ').trim();
    }
    if (id === 'linkedin') return (parts[1] || parts[0]).replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    if (id === 'snapchat') return '@' + (parts[1] || parts[0]);
    const h = parts[0].replace(/^@/, '');
    return '@' + h;
  } catch { return ''; }
}
