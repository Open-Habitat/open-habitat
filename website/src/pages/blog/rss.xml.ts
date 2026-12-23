import type { APIRoute } from 'astro';
import { blogDescription, blogTitle, postPath, publishedAt, publishedPosts, sharePath, shareSize } from '../../blog';

const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
const xml = (text: string) => text.replace(/[&<>"']/g, (c) => entities[c]);
const cdata = (html: string) => `<![CDATA[${html.replaceAll(']]>', ']]]]><![CDATA[>')}]]>`;
const clock = (s: number) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;

export const GET: APIRoute = async ({ site }) => {
  const abs = (path: string) => new URL(path, site).href;
  const url = (path: string) => xml(abs(path));
  const posts = await publishedPosts();
  const items = posts.map(({ id, data, rendered }) => {
    const post = url(postPath(id));
    // The post as a feed reader can show it: the text with the site's own
    // links made absolute. A reader runs no scene, loads no stylesheet and
    // draws no inline SVG with the page's styles, so the demo is its poster,
    // a figure is its description (each linking to the post) and a code
    // block is plain preformatted text without the page's frame and Copy
    // button. The browser check fails if any of those reach the feed.
    const text = (rendered?.html ?? '')
      .replace(/<div class="expressive-code">[\s\S]*?<\/figure><\/div>/g, (block) => {
        const lines = [...block.matchAll(/<div class="ec-line">([\s\S]*?)<\/div><\/div>/g)]
          .map(([, line]) => line.replace(/<[^>]*>/g, '').replace(/\n$/, ''));
        return `<pre><code>${lines.join('\n')}</code></pre>`;
      })
      .replace(/<svg\b[\s\S]*?<\/svg>/g, (svg) => {
        const title = /<title\b[^>]*>([\s\S]*?)<\/title>/.exec(svg)?.[1].trim();
        return `<p>${title ? `<em>Figure: ${title}</em> ` : ''}<a href="${post}">See the figure in the post.</a></p>`;
      })
      .replace(/\b(href|src)="\/(?!\/)/g, `$1="${url('/')}`);
    const { video } = data;
    const demo = video ? `<p><a href="${post}"><img src="${url(sharePath(id))}" width="${shareSize.width}" height="${shareSize.height}" alt="${xml(video.alt)}"></a></p>
<p><a href="${post}">Watch the demo in the post (${clock(video.length)}).</a></p>
` : '';
    const content = video?.placement === 'end' ? `${text}\n${demo}` : `${demo}${text}`;
    return `    <item>
      <title>${xml(data.title)}</title>
      <description>${xml(data.description)}</description>
      <link>${post}</link>
      <guid>${post}</guid>
      <pubDate>${publishedAt(data.date).toUTCString()}</pubDate>
      <content:encoded>${cdata(content)}</content:encoded>
    </item>`;
  });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>${xml(blogTitle)}</title>
    <description>${xml(blogDescription)}</description>
    <link>${url('/blog/')}</link>
    <atom:link href="${url('/blog/rss.xml')}" rel="self" type="application/rss+xml" />
${items.join('\n')}
  </channel>
</rss>`, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
