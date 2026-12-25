import type { APIRoute } from 'astro';
import { getPosts, isoDate, postUrl } from '../components/Blog/posts';

export const GET: APIRoute = async ({ site }) => {
  const posts = await getPosts();
  const newest = isoDate(posts[0].data.date);
  const pages = [
    { path: '/', lastmod: newest, changefreq: 'weekly', priority: '1.0' },
    { path: '/download/', lastmod: '2026-12-23', changefreq: 'weekly', priority: '0.8' },
    { path: '/blog/', lastmod: newest, changefreq: 'weekly', priority: '0.6' },
    { path: '/privacy/', lastmod: '2026-12-24', changefreq: 'yearly', priority: '0.3' },
    ...posts.map((post) => ({ path: postUrl(post), lastmod: isoDate(post.data.date), changefreq: 'yearly', priority: '0.5' })),
  ];

  const urls = pages.map(({ path, lastmod, changefreq, priority }) => `  <url>
    <loc>${new URL(path, site)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>`);

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
