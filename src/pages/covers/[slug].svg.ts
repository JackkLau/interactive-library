import type { APIRoute } from 'astro';
import { catalog, renderCover } from '../../lib/books';

export function getStaticPaths() {
  return catalog().filter(book => book.generated)
    .map(book => ({ params: { slug: book.slug }, props: { book } }));
}

export const GET: APIRoute = ({ props }) => new Response(renderCover(props.book), {
  headers: { 'Content-Type': 'image/svg+xml; charset=utf-8' },
});
