import { hasSupabase, createAdminClient } from '@/lib/supabase/server';
import { getSettings } from '@/lib/queries';
import SettingsManager from '@/components/admin/SettingsManager';
import LinksManager from '@/components/admin/LinksManager';
import { SITE } from '@/lib/site';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Admin — Paramètres' };

export default async function SettingsPage() {
  if (!hasSupabase()) return null;
  const settings = await getSettings();
  const sb = createAdminClient();
  const [{ data: clients }, qrStats] = await Promise.all([
    sb.from('clients').select('id,name').eq('site', SITE).order('sort'),
    getQrStats(sb),
  ]);
  return (
    <>
      <div className="adm-head"><div><h1 className="adm-h1">Paramètres du site</h1><p className="adm-sub">Ces informations s’affichent sur le site public.</p></div></div>
      <SettingsManager settings={settings} clients={clients || []} qrSection={<LinksManager links={settings.links} stats={qrStats} />} />
    </>
  );
}

// Ouvertures et clics de la page /qr sur 30 jours (table events : 'page_view'
// sur /qr, 'qr_click' sur /qr#bouton). Une erreur ne bloque jamais la page.
async function getQrStats(sb) {
  try {
    const since = new Date(Date.now() - 30 * 86400_000).toISOString();
    const { data, error } = await sb.from('events').select('type,path,session_id')
      .eq('site', SITE).gte('created_at', since).like('path', '/qr%').limit(20000);
    if (error) throw error;
    const rows = data || [];
    const views = rows.filter((r) => r.type === 'page_view' && r.path === '/qr');
    const clicks = rows.filter((r) => r.type === 'qr_click');
    const by = {};
    for (const c of clicks) { const k = String(c.path).split('#')[1] || '?'; by[k] = (by[k] || 0) + 1; }
    return {
      views: views.length,
      visitors: new Set(views.map((r) => r.session_id).filter(Boolean)).size,
      clicks: clicks.length,
      top: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 8),
    };
  } catch (e) { console.warn('[qr stats]', e?.message); return null; }
}
