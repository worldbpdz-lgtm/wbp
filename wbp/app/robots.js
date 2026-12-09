// robots.txt — le site public est ouvert, l'administration et l'application
// de l'équipe ne le sont pas (elles envoient aussi X-Robots-Tag: noindex).
import { SITE_URL } from '@/lib/seo';

export default function robots() {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/mobile', '/api/', '/qr', '/newsletter/'] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
