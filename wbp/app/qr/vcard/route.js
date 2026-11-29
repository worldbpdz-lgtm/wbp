import { getSettings } from '@/lib/queries';
import { SOCIALS, telHref } from '@/lib/links';

// Fiche contact (.vcf) téléchargée depuis la page /qr : un appui, et WBP est
// enregistré dans le répertoire du téléphone avec tous ses numéros.
export const dynamic = 'force-dynamic';

// Échappement vCard 3.0 : \ , ; et retours à la ligne.
const esc = (v) => String(v || '').replace(/[\r\n]+/g, ' ').replace(/([\\,;])/g, '\\$1').trim();
const num = (p) => telHref(p).replace(/^tel:/, '');
const DAYS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
function hoursText(h) {
  const d = [...(h?.days || [])].sort();
  if (!d.length) return '';
  const run = d.every((x, i) => i === 0 || x === d[i - 1] + 1) && d.length > 2;
  return `${run ? `${DAYS[d[0]]}–${DAYS[d[d.length - 1]]}` : d.map((x) => DAYS[x]).join(', ')} ${h.open}–${h.close}`;
}

export async function GET(request) {
  const { contact, links } = await getSettings();
  const origin = new URL(request.url).origin;
  const fax = String(contact.fax || '').replace(/^[^\d+]*/, '');
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    'N:;;;;',
    'FN:World Business Plus (WBP)',
    'ORG:SARL World Business Plus',
    `TITLE:${esc('Sécurité · Réseaux · Affichage — Dahua Algérie')}`,
    ...(contact.phones || []).filter(Boolean).map((p, i) => `TEL;TYPE=${i === 0 ? 'CELL,PREF' : 'CELL'}:${num(p)}`),
    ...(fax ? [`TEL;TYPE=WORK,VOICE:${num(fax)}`] : []),
    ...(contact.email ? [`EMAIL;TYPE=WORK,INTERNET:${esc(contact.email)}`] : []),
    `ADR;TYPE=WORK:;;${esc(contact.address?.fr || '')};;;;Algérie`,
    `URL:${origin}/`,
    ...SOCIALS.filter((s) => links.socials[s.id]).map((s) => `X-SOCIALPROFILE;TYPE=${s.id}:${links.socials[s.id]}`),
    `NOTE:${esc([hoursText(links.hours), 'Prix sur devis', origin + '/qr'].filter(Boolean).join(' · '))}`,
    'END:VCARD',
  ];
  return new Response(lines.join('\r\n') + '\r\n', {
    headers: {
      'Content-Type': 'text/vcard; charset=utf-8',
      'Content-Disposition': 'attachment; filename="World-Business-Plus.vcf"',
      'Cache-Control': 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
