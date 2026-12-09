// Voir app/_site/pages.js — même page pour le français (racine) et /ar, /en.
import { catalog as page } from '@/app/_site/pages';

export const generateMetadata = page.generateMetadata;
export default page.Page;
