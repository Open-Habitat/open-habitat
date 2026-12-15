import type { APIRoute } from 'astro';
import html from '../../../fixtures/blog-scene.html?raw';

// Keep the test media out of production just like its draft post.
export function getStaticPaths() {
  return import.meta.env.DEV || import.meta.env.MODE === 'blog-check'
    ? [{ params: { scene: 'playback' } }]
    : [];
}

export const GET: APIRoute = () => new Response(html, {
  headers: { 'Content-Type': 'text/html; charset=utf-8' },
});
