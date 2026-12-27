import type { APIRoute } from 'astro';
import path from 'node:path';
import sharp from 'sharp';
import { builtPosts, shareSize } from '../../../blog';

// A post's demo poster as a JPEG, rendered from the reviewed poster in
// public/ at build time. Link previews and feed readers show it; several of
// them do not take WebP, and a second hand-made file could drift from the
// poster. A post without a demo can name its own image (`share.image`);
// without either it has no such file and shares the site's.
export async function getStaticPaths() {
  return (await builtPosts())
    .filter(({ data }) => data.video || data.share)
    .map(({ id, data }) => ({ params: { slug: id }, props: { poster: data.video?.poster ?? data.share!.image } }));
}

export const GET: APIRoute = async ({ props }) => {
  // The build runs in the website directory, where public/ is.
  const poster = path.join(process.cwd(), 'public', props.poster);
  const jpeg = await sharp(poster)
    .resize({ ...shareSize, fit: 'cover' })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 85, mozjpeg: true })
    .toBuffer();
  return new Response(new Uint8Array(jpeg), { headers: { 'Content-Type': 'image/jpeg' } });
};
