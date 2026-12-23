# powerexplorer.net

The landing page of [PowerExplorer](https://github.com/k-kobetskoy/power-explorer-app), built with Astro.

| Command | Action |
| :-- | :-- |
| `npm ci` | Install dependencies |
| `npm run dev` | Start the site at `localhost:4321` |
| `npm run build` | Build the site into `dist/` |
| `npm run preview` | Serve the built site |

The build reads the latest release of the app from GitHub. It fails when there is no published release, or when the release lacks one of the files listed in `src/components/Download/releaseFiles.ts`.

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
