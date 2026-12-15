import type { APIRoute } from 'astro';
import { blogDescription, blogTitle, postPath, publishedPosts } from '../../blog';

const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
const xml = (text: string) => text.replace(/[&<>"']/g, (c) => entities[c]);

export const GET: APIRoute = async ({ site }) => {
  const url = (path: string) => xml(new URL(path, site).href);
  const posts = await publishedPosts();
  const items = posts.map(({ id, data }) => `    <item>
      <title>${xml(data.title)}</title>
      <description>${xml(data.description)}</description>
      <link>${url(postPath(id))}</link>
      <guid>${url(postPath(id))}</guid>
      <pubDate>${data.date.toUTCString()}</pubDate>
    </item>`);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xml(blogTitle)}</title>
    <description>${xml(blogDescription)}</description>
    <link>${url('/blog/')}</link>
    <atom:link href="${url('/blog/rss.xml')}" rel="self" type="application/rss+xml" />
${items.join('\n')}
  </channel>
</rss>`, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
