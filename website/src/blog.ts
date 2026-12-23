import { getCollection, getEntry } from 'astro:content';

export const blogTitle = 'Open Habitat Blog';
export const blogDescription = 'Short demos and notes from the maintainer of Open Habitat.';
// Drafts built only for the browser check: one post with a demo, one without.
export const fixtureSlugs = ['demo-fixture', 'text-fixture'];
export const postPath = (slug: string) => `/blog/${slug}/`;
// A post's demo poster as a JPEG for link previews and feed readers
// (src/pages/blog/[slug]/share.jpg.ts), since many of them do not take WebP.
export const sharePath = (slug: string) => `${postPath(slug)}share.jpg`;
export const shareSize = { width: 1200, height: 675 };

export async function publishedPosts() {
  const posts = await getCollection('blog', ({ id, data }) => !data.draft && !fixtureSlugs.includes(id));
  return posts.sort((a, b) => +b.data.date - +a.data.date || a.id.localeCompare(b.id));
}

// The pages a build writes: the published posts, plus every draft in the dev
// server and only the fixtures in the isolated browser-check build.
export async function builtPosts() {
  const posts = await publishedPosts();
  if (import.meta.env.DEV) {
    posts.push(...await getCollection('blog', ({ data }) => data.draft));
  } else if (import.meta.env.MODE === 'blog-check') {
    for (const slug of fixtureSlugs) {
      const fixture = await getEntry('blog', slug);
      if (!fixture?.data.draft) throw new Error(`The blog browser-test fixture ${slug} must be a draft`);
      posts.push(fixture);
    }
  }
  return posts;
}

// A post's date is a calendar day. Where a moment is required (the feed's
// pubDate, article:published_time) it is noon UTC of that day: midnight UTC
// would be the previous evening in the Americas and would make a post that
// came out in the afternoon look most of a day old, while noon falls on the
// post's own date in nearly every time zone.
export const publishedAt = (date: Date) => new Date(+date + 12 * 3_600_000);

const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' });
export const dateLabel = (date: Date) => dateFormat.format(date);
export const dateValue = (date: Date) => date.toISOString().slice(0, 10);
