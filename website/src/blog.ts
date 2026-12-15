import { getCollection } from 'astro:content';

export const blogTitle = 'Open Habitat Blog';
export const blogDescription = 'Short demos and notes from the maintainer of Open Habitat.';
export const fixtureSlug = 'demo-fixture';
export const postPath = (slug: string) => `/blog/${slug}/`;

export async function publishedPosts() {
  const posts = await getCollection('blog', ({ id, data }) => !data.draft && id !== fixtureSlug);
  return posts.sort((a, b) => +b.data.date - +a.data.date || a.id.localeCompare(b.id));
}

const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' });
export const dateLabel = (date: Date) => dateFormat.format(date);
export const dateValue = (date: Date) => date.toISOString().slice(0, 10);
