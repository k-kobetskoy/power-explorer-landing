# powerexplorer.net

The landing page of [Power Explorer](https://github.com/k-kobetskoy/power-explorer-app), built with Astro.

| Command | Action |
| :-- | :-- |
| `npm ci` | Install dependencies |
| `npm run dev` | Start the site at `localhost:4321` |
| `npm run build` | Build the site into `dist/` |
| `npm run preview` | Serve the built site |
| `npm test` | Test the share link API and the reading of a shared record |

The build reads the latest release of the app from GitHub. It fails when there is no published release, or when the release lacks one of the files listed in `src/components/Download/releaseFiles.ts`.

## Share links

`/q/<id>#<key>` shows a query that the app has shared. The app encrypts the query and the key stays after the `#`, so the server only holds bytes it cannot read. `functions/api/share/` stores them for one day, `src/pages/q.astro` reads them in the browser. The released app depends on the API and on the record in `test/fixtures/share-record.json`: change them only in a way that older app versions accept.

| Request | Answer |
| :-- | :-- |
| `POST /api/share` with `{ "data": "<base64url, up to 100 KB of bytes>", "account": "<64 hex, optional>" }` | 201 `{ "id", "expiresAt" }`, 400, 403 (other origin), 413, 429 `{ "retryAt" }`, 503 |
| `GET /api/share/<id>` | 200 `{ "data", "expiresAt" }`, 400, 404, 503 |

The Cloudflare Pages project needs these, separately for Production and Preview. Without the bindings the API answers 503 and the rest of the site works. Do not add a `wrangler` config file: it takes these settings away from the dashboard.

| Name | What it is |
| :-- | :-- |
| `SHARE_KV` | KV namespace binding: the shared queries |
| `SHARE_DB` | D1 database binding: the daily counts. The function creates its tables |
| `SHARE_LIMIT_ACCOUNT` | Variable, optional: new links a day for an account, 20 |
| `SHARE_LIMIT_IP` | Variable, optional: a day for one IP address (an IPv6 /64), 100 |
| `SHARE_LIMIT_IP_ANONYMOUS` | Variable, optional: a day for one IP address without an account, 20 |
| `SHARE_LIMIT_TOTAL` | Variable, optional: a day in total, 900. KV on the free plan takes 1,000 writes a day |
| `SHARE_ORIGINS` | Variable, optional: comma separated origins that may call the API, instead of the site, the published extension and the desktop app |

To run it locally, with KV and D1 simulated on your computer (no Cloudflare account):

```
npm run build
npx wrangler@4.177.0 pages dev dist --kv SHARE_KV --d1 SHARE_DB=share-local
```

To try the page with a test build of the extension, set `PUBLIC_EXTENSION_ID` for `npm run build`.

## Adding a blog post

Add one Markdown file to `src/content/blog/` and put its images in a folder next to it. The file name is the address of the post: `release-0-0-4.md` becomes `/blog/release-0-0-4/`. Use only lower case letters, digits and hyphens.

```markdown
---
title: "The title of the post"
description: "One or two sentences. Shown in the list, on the home page and in search results."
date: 2026-12-23
image: ./release-0-0-4/extension.webp
imageAlt: "What the image shows"
---

Text of the post. Start headings with `##`.

![What the image shows](./release-0-0-4/extension.webp)
*A caption, in italics on the line right under the image.*
```

All five fields are required. The newest date comes first, on the home page too, and the sitemap picks the post up by itself.

To show an image that `src/images/home/` already has, link to it (`../../images/home/totals.webp`) and do not copy it: Astro merges identical files, and a copy can remove the original from the built home page.

To show the interactive example of joins (`src/components/JoinExample/`), put `<!-- join-example -->` on a line of its own between two paragraphs, with an empty line on both sides. A post can have one such mark: a second one fails the build.

## License

The source code, texts and images of this site are published for reading only. See [LICENSE](LICENSE).
