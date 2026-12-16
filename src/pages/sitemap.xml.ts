import type { APIRoute } from 'astro';
import { catalog } from '../lib/books';

export const GET: APIRoute = ({ site }) => {
  const links = ['/', ...catalog().map(book => book.href)];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${links.map(path => `  <url><loc>${new URL(path, site).href}</loc></url>`).join('\n')}
</urlset>`, { headers: { 'Content-Type': 'application/xml' } });
};
