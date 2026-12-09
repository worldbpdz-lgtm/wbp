'use client';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { trackEvent } from '@/app/actions';
import { useApp } from '@/components/ctx';

function sessionId() {
  try {
    let id = localStorage.getItem('wbp_sid');
    if (!id) { id = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()); localStorage.setItem('wbp_sid', id); }
    return id;
  } catch { return null; }
}

export default function Analytics() {
  const pathname = usePathname();
  const { route } = useApp() || {};
  const last = useRef(null);
  useEffect(() => {
    if (!pathname || last.current === pathname) return;
    last.current = pathname;
    // L'URL produit est désormais un slug (/product/dahua-…-r0029, éventuellement
    // préfixé /ar ou /en) : l'identifiant vient de la route déjà résolue.
    const productId = route?.view === 'product' ? route.params?.id : null;
    const payload = productId
      ? { type: 'product_view', path: pathname, productId, sessionId: sessionId() }
      : { type: 'page_view', path: pathname, sessionId: sessionId() };
    const id = setTimeout(() => { trackEvent(payload).catch(() => {}); }, 350);
    return () => clearTimeout(id);
  }, [pathname, route?.view, route?.params?.id]);
  return null;
}
