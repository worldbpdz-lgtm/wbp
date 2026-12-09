'use client';
// Lien interne crawlable : un vrai <a href> (Next <Link>) vers l'URL localisée
// d'une vue du site. Remplace les anciens <button onClick={nav(…)}> que Google
// ne pouvait pas suivre — le rendu visuel reste celui des classes existantes.
import Link from 'next/link';
import { useApp } from '@/components/ctx';

export default function Go({ to = 'home', params, className = '', children, ...rest }) {
  const { href } = useApp();
  return (
    <Link href={href(to, params || {})} className={`go ${className}`.trim()} {...rest}>
      {children}
    </Link>
  );
}
